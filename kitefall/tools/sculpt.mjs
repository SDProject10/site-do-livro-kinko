// Sculpts every character as layered distance fields (skin, cloth, leather, metal...), turns each layer into a
// skinned mesh with baked shading, and packs the lot into js/bodies.js.   Run: node tools/sculpt.mjs [kite thug ...]
import fs from 'fs'; import zlib from 'zlib'; import { Worker, isMainThread, workerData, parentPort } from 'worker_threads'; import { fileURLToPath } from 'url'; import path from 'path';
import { J, NAMES } from '../js/bones.js';

/* ---------- shapes ---------- */
const { hypot, abs, min, max, sin, cos, exp, floor, sqrt } = Math, clamp = (x, a, b) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const U = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }, smax = (a, b, k) => -smin(-a, -b, k);
const cap = (ax, ay, az, bx, by, bz, ra, rb = ra, fz = 1) => { const X = bx - ax, Y = by - ay, Z = (bz - az) / fz, L = X * X + Y * Y + Z * Z || 1e-9; return (x, y, z) => { const px = x - ax, py = y - ay, pz = (z - az) / fz, t = clamp((px * X + py * Y + pz * Z) / L, 0, 1); return (hypot(px - X * t, py - Y * t, pz - Z * t) - ra - (rb - ra) * t) * min(1, fz); }; };
const ell = (cx, cy, cz, rx, ry, rz) => (x, y, z) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k = hypot(a, b, c); if (k < 1e-4) return -min(rx, ry, rz); return k * (k - 1) / hypot(a / rx, b / ry, c / rz); };
const rbox = (cx, cy, cz, hx, hy, hz, r, rx = 0, ry = 0, rz = 0) => { const cX = cos(rx), sX = sin(rx), cY = cos(ry), sY = sin(ry), cZ = cos(rz), sZ = sin(rz); return (x, y, z) => {
  x -= cx; y -= cy; z -= cz; let t = x * cZ + y * sZ; y = -x * sZ + y * cZ; x = t; t = x * cY - z * sY; z = x * sY + z * cY; x = t; t = y * cX + z * sX; z = -y * sX + z * cX; y = t;
  const a = abs(x) - hx + r, b = abs(y) - hy + r, c = abs(z) - hz + r; return hypot(max(a, 0), max(b, 0), max(c, 0)) + min(max(a, b, c), 0) - r; }; };
const cylX = (cx, cy, cz, r, h, rd = 0.003) => (x, y, z) => { const a = hypot(y - cy, z - cz) - r + rd, b = abs(x - cx) - h + rd; return hypot(max(a, 0), max(b, 0)) + min(max(a, b), 0) - rd; };
const cylZ = (cx, cy, cz, r, h, rd = 0.003) => { const f = cylX(cz, cy, cx, r, h, rd); return (x, y, z) => f(z, y, x); };
const ring = (cx, cy, cz, R, r, ax = 2) => (x, y, z) => { x -= cx; y -= cy; z -= cz; return ax === 0 ? hypot(hypot(y, z) - R, x) - r : ax === 1 ? hypot(hypot(x, z) - R, y) - r : hypot(hypot(x, y) - R, z) - r; };
const off = (f, o) => (x, y, z) => f(x, y, z) - o, cut = (f, g, k = 0.006) => (x, y, z) => smax(f(x, y, z), g(x, y, z), k), sub = (f, g, k = 0.006) => (x, y, z) => smax(f(x, y, z), -g(x, y, z), k);
const band = (f, o, pl, w, k = 0.005) => (x, y, z) => smax(f(x, y, z) - o, abs(pl(x, y, z)) - w, k);
const h3 = (i, j, k) => { let n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const nz = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z); x -= i; y -= j; z -= k; const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z), l = (a, b, t) => a + (b - a) * t; return l(l(l(h3(i, j, k), h3(i + 1, j, k), u), l(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), l(l(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), l(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w) * 2 - 1; };
const ridge = (x, y, z) => 1 - 2 * abs(nz(x, y, z)); // creases rather than bumps
const front = (f, x, y, z0 = 0.3) => { let z = z0; for (let i = 0; i < 80; i++) { const d = f(x, y, z); if (d < 2e-4) break; z -= d * 0.7; } return z; };
const back = (f, x, y) => -front((a, b, c) => f(a, b, -c), x, y);
// every shape below is written for the left side (x >= 0) and mirrored

/* ---------- anatomy ---------- */
function anatomy({ m = 1, w = 1, belly = 0, arm = 1 } = {}) {
  const torso = U(0.045, ell(0, 1.305, -0.008, 0.143 * w, 0.18, 0.108 * m), ell(0, 1.12, 0.004 + belly * 0.02, 0.114 * w + belly * 0.03, 0.14, 0.086 + belly * 0.05), ell(0, 0.965, -0.004, 0.137 * w, 0.1, 0.098),
    ell(0.066 * w, 1.345, 0.066 * m, 0.076 * w, 0.054, 0.042 * m), cap(0.12 * w, 1.37, -0.045, 0.088 * w, 1.14, -0.025, 0.05 * m, 0.036), cap(0.02, 1.52, -0.034, 0.145, 1.452, -0.026, 0.036 * m, 0.045 * m));
  const glute = ell(0.066, 0.925, -0.052, 0.08, 0.085, 0.066);
  const armS = U(0.024, ell(0.2, 1.437, -0.01, 0.075 * m, 0.064 * m, 0.066 * m), cap(0.2, 1.435, -0.01, 0.45, 1.435, -0.01, 0.052 * m * arm, 0.04 * m), ell(0.33, 1.434, 0.012, 0.088, 0.041 * m * arm, 0.04 * m * arm), ell(0.31, 1.436, -0.034, 0.1, 0.041 * m * arm, 0.036 * m * arm),
    cap(0.45, 1.435, -0.01, 0.54, 1.435, -0.008, 0.041 * m, 0.046 * m * arm), cap(0.54, 1.435, -0.008, 0.7, 1.433, -0.008, 0.045 * m * arm, 0.029 * m, 1.12), ell(0.515, 1.44, 0.012, 0.07, 0.036 * m, 0.036 * m));
  const leg = U(0.026, cap(0.1, 0.92, -0.004, 0.105, 0.53, 0.004, 0.088 * m, 0.053), ell(0.112, 0.755, 0.022, 0.074 * m, 0.19, 0.074 * m), ell(0.1, 0.74, -0.03, 0.068 * m, 0.19, 0.062 * m), ell(0.105, 0.508, 0.016, 0.05, 0.055, 0.052),
    cap(0.105, 0.5, 0.006, 0.105, 0.09, -0.014, 0.05, 0.034), ell(0.112, 0.365, -0.026, 0.05 * m, 0.125, 0.05 * m));
  const neck = U(0.02, cap(0, 1.44, -0.022, 0, 1.61, -0.004, 0.06 * m, 0.054 * (m + 1) / 2), cap(0.018, 1.475, 0.036, 0.05, 1.63, -0.012, 0.014, 0.014));
  const trunk = U(0.035, torso, glute, leg);
  return { torso, armS, leg, neck, glute, trunk, all: U(0.03, trunk, armS, neck) };
}
const FING = [[0.786, 0.0325, 0.074, 0.004], [0.792, 0.0108, 0.083, 0.0015], [0.788, -0.0108, 0.077, -0.0015], [0.778, -0.0315, 0.06, -0.005]];
function hand(o = 0, bare = false) {
  const f = [rbox(0.744, 1.431, 0, 0.044 + o, 0.0145 + o, 0.0415 + o, 0.013 + o), cap(0.69, 1.433, -0.008, 0.72, 1.432, -0.004, 0.029 + o, 0.027 + o, 1.15), ell(0.736, 1.421, 0.026, 0.032 + o, 0.015 + o, 0.017 + o), ell(0.74, 1.421, -0.022, 0.034 + o, 0.012 + o, 0.014 + o)];
  const palm = U(0.012, ...f), fg = FING.map(([x, z, l, s]) => U(0.004, cap(x - 0.012, 1.432, z, x + l * 0.5, 1.431, z + s * 0.6, 0.0096 + o, 0.0088 + o), cap(x + l * 0.5, 1.431, z + s * 0.6, x + l, 1.427, z + s, 0.0088 + o, 0.0076 + o), ell(x - 0.004, 1.441, z, 0.011, 0.006, 0.008)));
  const th = U(0.006, cap(0.722, 1.424, 0.03, 0.758, 1.418, 0.058, 0.0135 + o, 0.0115 + o), cap(0.758, 1.418, 0.058, 0.797, 1.414, 0.07, 0.0108 + o, 0.0088 + o));
  const nails = bare ? (x, y, z) => 0 : null;
  return (x, y, z) => { let d = 1; for (const q of fg) d = min(d, q(x, y, z)); d = smin(d, palm(x, y, z), 0.007); return smin(d, th(x, y, z), 0.009); };
}
const EX = 0.0318, EY = 1.684, EZ = 0.0668;
function headForm({ jaw = 1, nose = 1, brow = 1, heavy = 0 } = {}) {
  const cran = U(0.03, ell(0, 1.716, -0.012, 0.0765, 0.087, 0.095), ell(0, 1.735, 0.03, 0.06, 0.05, 0.055));
  const mass = U(0.02, cran, ell(0, 1.655, 0.02, 0.06, 0.08, 0.064), cap(0.05 * jaw, 1.63, 0.0, 0.016 * jaw, 1.588, 0.058, 0.021, 0.0195), ell(0.043, 1.66, 0.05, 0.023, 0.017 + heavy * 0.004, 0.024), cap(0.012, 1.6985, 0.0785, 0.047, 1.7015, 0.058, 0.0112 * brow, 0.01), ell(0, 1.619, 0.06, 0.03, 0.022, 0.0235), ell(0, 1.588, 0.0675, 0.019 * jaw, 0.0135, 0.014));
  const sock = ell(0.0325, 1.6825, 0.093, 0.0205, 0.0125, 0.0215);
  const nos = U(0.008, cap(0, 1.695, 0.0785, 0, 1.6565, 0.0985, 0.0068, 0.0098 * nose), ell(0, 1.654, 0.0985, 0.0105 * nose, 0.0088, 0.0098), ell(0.0118 * nose, 1.6505, 0.0885, 0.0078, 0.0068, 0.0105));
  const holes = ell(0.0062, 1.6445, 0.0955, 0.0036, 0.0036, 0.0052);
  const lips = U(0.004, cap(0, 1.6262, 0.0818, 0.021, 1.6215, 0.0705, 0.0052, 0.0026), cap(0, 1.6158, 0.0808, 0.017, 1.6172, 0.0715, 0.0064, 0.0036)), line = cap(0, 1.621, 0.0905, 0.0225, 1.6205, 0.0755, 0.0014, 0.0011);
  const lidS = ell(EX, EY, EZ, 0.0157, 0.0157, 0.0157), slit = (x, y, z) => { const u = (x - EX) / 0.0148; return max(abs(y - EY + 0.0008 + u * -0.0012) - 0.0046 * max(0.02, 1 - u * u), 0.062 - z); };
  const ear = sub(U(0.006, ell(0.0785, 1.674, -0.014, 0.0085, 0.029, 0.0175), ell(0.0755, 1.654, -0.007, 0.007, 0.01, 0.008)), ell(0.0885, 1.678, -0.0095, 0.0075, 0.0185, 0.0098), 0.005);
  const solid = U(0.012, mass, nos);
  const f = (x, y, z) => { let d = mass(x, y, z); if (d > 0.05) return d; d = smax(d, -sock(x, y, z), 0.012); d = smin(d, nos(x, y, z), 0.009); d = smin(d, lips(x, y, z), 0.0045); d = smax(d, -line(x, y, z), 0.0028); d = smax(d, -holes(x, y, z), 0.003); d = smin(d, smax(lidS(x, y, z), -slit(x, y, z), 0.0016), 0.0045); d = smax(d, -max(slit(x, y, z), lidS(x, y, z) - 0.004), 0.001); return smin(d, ear(x, y, z), 0.006); };
  return { f, cran, solid, eye: ell(EX, EY, EZ, 0.0138, 0.0138, 0.0138) };
}

/* ---------- cloth ---------- */
// creases gather where cloth is pushed together: elbows, wrists, waist, crotch, knees, ankles
const foldArm = (a, s = 0) => (x, y, z) => { const m = exp(-(((x - 0.46) / 0.075) ** 2)) + 0.75 * ss(0.56, 0.68, x) + 0.6 * exp(-(((x - 0.21) / 0.06) ** 2)); return a * m * ridge(x * 27 + y * 9 + s, y * 9 + z * 7, z * 11 + s * 3) + a * 0.35 * nz(x * 13 + s, y * 13, z * 13); };
const foldLeg = (a, s = 0, ank = 0.2) => (x, y, z) => { const m = exp(-(((y - 0.5) / 0.09) ** 2)) + 0.95 * exp(-(((y - ank) / 0.1) ** 2)) + 0.85 * exp(-(((y - 0.89) / 0.06) ** 2)) * ss(-0.02, 0.05, z); return a * m * ridge(x * 9 + s, y * 25 + x * 8 + z * 5, z * 10 + s * 2) + a * 0.4 * nz(x * 9 + s, y * 9, z * 9); };
const foldTorso = (a, s = 0, hem = 1.1) => (x, y, z) => { const m = exp(-(((y - hem - 0.05) / 0.07) ** 2)) + 0.5 * exp(-(((x - 0.15) / 0.05) ** 2)) * ss(1.2, 1.36, y); return a * m * ridge(x * 13 + s, y * 23 + x * 14, z * 11 + s) + a * 0.35 * nz(x * 10 + s, y * 12, z * 10); };
const disp = (f, ...g) => (x, y, z) => { const d = f(x, y, z); if (abs(d) > 0.05) return d; let o = 0; for (const q of g) o += q(x, y, z); return d - o; };

function boots(A, { top = 0.36, w = 1, tread = 0.004 } = {}) {
  const shaft = U(0.02, cap(0.106, top + 0.03, -0.014, 0.106, 0.1, -0.014, 0.066 * w, 0.049 * w), ell(0.108, 0.12, -0.012, 0.05 * w, 0.045, 0.056 * w)), foot = U(0.025, cap(0.107, 0.07, -0.045, 0.111, 0.058, 0.07, 0.046 * w, 0.045 * w), ell(0.1135, 0.052, 0.105, 0.05 * w, 0.041, 0.062 * w), ell(0.108, 0.1, 0.03, 0.036, 0.034, 0.05));
  let b = U(0.03, shaft, foot); b = cut(b, (x, y) => y - top, 0.008); b = cut(b, (x, y) => 0.024 - y, 0.004);
  const crease = (x, y, z) => 0.0035 * exp(-(((y - 0.125) / 0.04) ** 2)) * ridge(x * 12, y * 38 + z * 16, z * 10) + 0.0025 * exp(-(((z - 0.075) / 0.03) ** 2)) * ridge(x * 8, y * 9, z * 45);
  const up = disp(b, crease);
  const print = (x, y, z) => { const t = clamp((z + 0.05) / 0.165, 0, 1); return hypot(x - 0.107 - 0.007 * t, max(0, abs(z - 0.033) - 0.083)) - (0.047 + 0.0065 * sin(t * 3.1)) * w; };
  const sole = (x, y, z) => { let d = smax(print(x, y, z) - 0.004, abs(y - 0.0165) - 0.0165, 0.005); d = smax(d, -smax(abs(z + 0.0) - 0.022, y - 0.011, 0.006), 0.006); const g = abs(((z * 60) % 1 + 1) % 1 - 0.5) / 60 - 0.0018; return y < 0.02 ? smax(d, -smax(g, y - tread, 0.002), 0.002) : d; };
  const lace = []; for (let i = 0; i < 6; i++) { const y = 0.135 + i * 0.032, z = front(b, 0.106, y) + 0.001; if (y < top - 0.02) lace.push(cap(0.086, y, z - 0.007, 0.126, y + 0.012, z - 0.004, 0.0036), cap(0.126, y, z - 0.006, 0.086, y + 0.012, z - 0.004, 0.0036)); }
  return { up, sole, base: b, lace: lace.length ? U(0.001, ...lace) : null, toe: band(b, 0.004, (x, y, z) => 0.18 - z, 0.075, 0.006) };
}
const strapTorso = (base, o, x0, w) => band(base, o, (x) => x - x0, w, 0.004);

/* ---------- the cast ---------- */
// layer: { f, c palette slot, t material, h cell size, w bone or falloff, half: build the left side and mirror }
const CLOTH = 0, CANVAS = 1, LEATHER = 2, RUBBER = 3, HARD = 4, METAL = 5, SKIN = 6, HAIR = 7, EYE = 8, GLASS = 9, RIB = 10, GLOW = 11, QUILT = 12;
const CAST = {
  kite() {
    const A = anatomy({ m: 0.98, w: 0.98 }), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o });
    const abs_ = (x, y, z) => z > 0 ? 0.0035 * exp(-(((x - 0.036) / 0.03) ** 2)) * sin((y - 0.98) * 82) * ss(0.98, 1.02, y) * ss(1.2, 1.12, y) : 0;
    const suit = disp(cut(A.all, (x, y) => x - 0.7, 0.004), foldLeg(0.0022, 1, 0.42), abs_);
    add(off(suit, 0.002), 2, CLOTH, { h: 0.0095 });
    // cropped flight jacket: padded yoke, raised front panel, knit hem and cuffs
    const jb = U(0.035, off(A.torso, 0.015), off(A.armS, 0.013), cap(0.45, 1.435, -0.01, 0.62, 1.434, -0.008, 0.055, 0.049)), hem = 1.135;
    const zip = (x, y, z) => z > 0 ? 0.003 * ss(0.017, 0.012, x) + 0.0025 * ss(0.003, 0.007, x) * ss(0.02, 0.013, x) : 0, quilt = (x, y, z) => { const m = ss(1.385, 1.4, y) * ss(0.35, 0.33, x); if (m <= 0) return 0; const u = x * 34, v = z * 34; return m * (0.0035 * (1 - max(abs(cos(u + v)) ** 14, abs(cos(u - v)) ** 14))); };
    const jac = disp(cut(cut(jb, (x, y) => hem - y, 0.012), x => x - 0.636, 0.008), foldArm(0.0052, 2), foldTorso(0.005, 5, hem), zip, quilt);
    add(jac, 0, CANVAS, { h: 0.0085 });
    add(cut(band(off(A.torso, 0.012), 0.004, (x, y) => y - (hem - 0.012), 0.022, 0.009), (x, y, z) => -z - 9, 0.001), 5, RIB, { h: 0.0075 });
    add(band(U(0.03, off(A.armS, 0.017), cap(0.6, 1.434, -0.008, 0.68, 1.433, -0.008, 0.041, 0.038)), 0, x => x - 0.65, 0.017, 0.007), 5, RIB, { h: 0.006, half: 1 });
    // stand collar
    const col = (x, y, z) => { const r = hypot(x, (z + 0.012 - (y - 1.5) * 0.2) * 0.94) - 0.078 - (y - 1.5) * 0.06; return smax(abs(r) - 0.007, abs(y - 1.512 + z * 0.18) - 0.034, 0.008); }; add(col, 0, CANVAS, { h: 0.0065, w: 'chest' });
    // climbing harness over the lot
    const B = (x, y, z) => min(jac(x, y, z), suit(x, y, z) - 0.002), T = U(0.02, off(A.torso, 0.015), A.trunk);
    const straps = [band(T, 0.0095, (x, y, z) => x - 0.083 - (1.42 - y) * 0.09, 0.0145), band(T, 0.0085, (x, y, z) => y - 1.262, 0.0125), band(off(A.trunk, 0.004), 0.011, (x, y, z) => y - 1.012 - z * 0.1, 0.0205)];
    const loops = band(U(0.02, A.leg, A.glute), 0.0105, (x, y, z) => (y - 0.81 - (x - 0.1) * 0.75 + z * 0.12) * 0.8, 0.0155);
    add((x, y, z) => { let d = 1; const t = smax(straps[0](x, y, z), 1.0 - y, 0.003); d = min(t, straps[1](x, y, z), straps[2](x, y, z)); return x > 0.21 || y > 1.52 ? max(d, 0.02) : d; }, 6, CLOTH, { h: 0.0065 });
    add(loops, 6, CLOTH, { h: 0.0065 });
    const fz = front(T, 0, 1.262), bz = front(A.trunk, 0, 1.012), sz = front(T, 0.092, 1.33);
    const hw = [sub(rbox(0, 1.262, fz + 0.012, 0.024, 0.019, 0.007, 0.005), rbox(0, 1.262, fz + 0.02, 0.013, 0.009, 0.01, 0.003), 0.002), rbox(0, 1.012, bz + 0.018, 0.031, 0.023, 0.008, 0.005), rbox(0.092, 1.325, sz + 0.011, 0.02, 0.012, 0.005, 0.003, 0, 0.35), rbox(0.105, 0.822, front(A.leg, 0.105, 0.822) + 0.012, 0.018, 0.013, 0.005, 0.003), sub(ring(0.15, 0.965, 0.03, 0.022, 0.0042, 0), rbox(0, 0, 0, 0.001, 0.001, 0.001, 0), 0.001), ring(0.15, 0.965, -0.03, 0.022, 0.0042, 0)];
    add((x, y, z) => { let d = 1; for (const q of hw) d = min(d, q(x, y, z)); return d; }, 7, METAL, { h: 0.0042, w: 0.02 });
    add(U(0.004, rbox(0.142, 0.99, -0.045, 0.017, 0.034, 0.03, 0.009), rbox(0.146, 1.012, -0.045, 0.018, 0.013, 0.032, 0.006), rbox(0.05, 0.99, -0.118, 0.034, 0.028, 0.017, 0.009)), 8, LEATHER, { h: 0.0055, w: 'hips' });
    // courier pack: a hard shell shaped like a folded kite
    const zb = back(T, 0, 1.33), pack = (x, y, z) => { const u = (y - 1.325) / 0.15, half = 0.088 * (u > 0 ? 1 - 0.35 * u * u : 1 - 0.55 * u * u); return smax(smax(x - half, abs(y - 1.325) - 0.148, 0.03), abs(z - zb + 0.026 + 0.012 * u * u + x * x * 1.6 * -1) - 0.03, 0.02); };
    add(sub(pack, (x, y, z) => max(abs(abs(x - 0.0) - 0.058 + (y - 1.325) * 0.08) - 0.002, z - zb + 0.045), 0.003), 0, HARD, { h: 0.0065, w: 'chest' });
    add(U(0.004, rbox(0, 1.205, zb - 0.04, 0.04, 0.012, 0.02, 0.005), rbox(0.07, 1.42, zb - 0.02, 0.014, 0.02, 0.028, 0.005)), 9, METAL, { h: 0.005, w: 'chest' });
    // gloves
    const cuff = cap(0.655, 1.433, -0.008, 0.715, 1.432, -0.006, 0.043, 0.0365, 1.05), gl = U(0.012, hand(0.003), cut(sub(cuff, x => 0, 0.001), x => abs(x - 0.692) - 0.024, 0.006));
    add(disp(U(0.01, hand(0.003), cut(cuff, x => abs(x - 0.692) - 0.024, 0.006)), (x, y, z) => 0.0016 * exp(-(((x - 0.705) / 0.03) ** 2)) * ridge(x * 60, y * 18, z * 18)), 8, LEATHER, { h: 0.0036, half: 1, w: 0.007 });
    add((x, y, z) => { let d = rbox(0.75, 1.4495, 0, 0.022, 0.0045, 0.031, 0.004)(x, y, z); for (const [fx, z0] of FING) d = min(d, rbox(fx - 0.003, 1.4455, z0, 0.011, 0.005, 0.0082, 0.0038)(x, y, z)); return min(d, rbox(0.692, 1.434, -0.05, 0.016, 0.014, 0.004, 0.003)(x, y, z)); }, 1, HARD, { h: 0.0036, half: 1, w: 'haL' });
    // boots
    const bt = boots(A, { top: 0.375 }); add(bt.up, 0, LEATHER, { h: 0.0065, half: 1 }); add(bt.sole, 9, RUBBER, { h: 0.0048, half: 1, w: 'ftL' }); add(bt.toe, 1, RUBBER, { h: 0.006, half: 1, w: 'ftL' });
    add((x, y, z) => { let d = 1; for (const [Y, t] of [[0.355, 0.05], [0.24, 0.1], [0.13, -0.5]]) d = min(d, band(bt.base, 0.0062, (a, b, c) => (b - Y + c * t) * (abs(t) > 0.3 ? 0.9 : 1), 0.0115, 0.004)(x, y, z)); return d; }, 1, LEATHER, { h: 0.005, half: 1 });
    add((x, y, z) => min(rbox(0.17, 0.355, -0.01, 0.006, 0.014, 0.012, 0.003)(x, y, z), rbox(0.166, 0.243, -0.014, 0.006, 0.014, 0.012, 0.003)(x, y, z)), 7, METAL, { h: 0.0045, half: 1, w: 'shL' });
    // knee and shin armour
    const kn = (x, y, z) => { const a = smax(ell(0.106, 0.507, 0.02, 0.058, 0.064, 0.063)(x, y, z), 0.032 - z, 0.01), b = smax(ell(0.106, 0.507, 0.012, 0.047, 0.054, 0.056)(x, y, z), -1, 0.01); return smax(a, -b, 0.004); };
    add((x, y, z) => smax(kn(x, y, z), -(abs(abs(y - 0.507) - 0.024) - 0.0016), 0.002), 0, HARD, { h: 0.0048, half: 1, w: 'kneeL' }); add(band(A.leg, 0.0075, (x, y, z) => y - 0.548 + z * 0.12, 0.009), 6, CLOTH, { h: 0.0055, half: 1 }); add(band(A.leg, 0.0075, (x, y, z) => y - 0.462 - z * 0.12, 0.009), 6, CLOTH, { h: 0.0055, half: 1 });
    // elbow pads
    add(smaxF(ell(0.456, 1.435, -0.026, 0.05, 0.05, 0.05), (x, y, z) => z + 0.036, 0.008), 1, HARD, { h: 0.0048, half: 1, w: 'faL' });
    // helmet
    const S = U(0.03, ell(0, 1.694, -0.01, 0.11, 0.121, 0.13), ell(0, 1.625, 0.028, 0.082, 0.056, 0.095), cap(0.05, 1.61, -0.03, 0, 1.61, -0.05, 0.05, 0.05)), R = (x, y, z) => { const yc = 1.697 - 0.9 * x * x, hh = 0.05 - 1.5 * x * x; return smax(abs(y - yc) - hh, 0.004 - z, 0.014); };
    const fin = (x, y, z) => smax(smax(x - 0.0085, S(x, y, z) - 0.012 * ss(0.125, -0.02, z), 0.006), 1.735 - y - 0.4 * max(0, -z - 0.02), 0.01);
    let shell = (x, y, z) => { const s = S(x, y, z); let d = smax(s, -smax(R(x, y, z) - 0.006, -(s + 0.017), 0.003), 0.003); d = smax(d, 1.575 - y - z * 0.05, 0.008); return smin(d, fin(x, y, z), 0.006); };
    add(shell, 0, HARD, { h: 0.0042, w: 'head' }); add((x, y, z) => smax(S(x, y, z) + 0.0005, R(x, y, z) + 0.0005, 0.004), 10, GLASS, { h: 0.0045, w: 'head' });
    add((x, y, z) => { const s = S(x, y, z), r = R(x, y, z); return smax(abs(r - 0.0065) - 0.0065, abs(s - 0.0005) - 0.0058, 0.004); }, 9, RUBBER, { h: 0.004, w: 'head' });
    add(U(0.003, sub(cylX(0.112, 1.672, -0.014, 0.037, 0.014, 0.006), cylX(0.13, 1.672, -0.014, 0.024, 0.009, 0.002), 0.002), cap(0.108, 1.66, 0.01, 0.094, 1.622, 0.07, 0.0085, 0.006)), 9, RUBBER, { h: 0.004, w: 'head' }); add(U(0.002, cylX(0.121, 1.672, -0.014, 0.018, 0.006, 0.004)), 11, GLOW, { h: 0.0045, w: 'head' });
    add((x, y, z) => smax(U(0.02, cap(0, 1.5, -0.012, 0, 1.6, -0.006, 0.066, 0.075))(x, y, z), abs(y - 1.56) - 0.03, 0.01), 6, RIB, { h: 0.007, w: 'neck' });
    // scarf wrapped twice round the collar
    const sc = (x, y, z) => { const a = Math.atan2(x, z + 0.01), w = sin(a * 3 + 1) * 0.004, l = (R0, Y, rr, t) => { const r = hypot(x, z + 0.01) - R0, h = y - Y - cos(a) * t - w; return hypot(r, h * 0.8) - rr; }; let d = smin(l(0.094, 1.498, 0.0245, -0.018), l(0.088, 1.53, 0.021, 0.004), 0.008); d = smin(d, ell(0.03, 1.475, 0.098, 0.03, 0.026, 0.017)(x, y, z), 0.01); return d - 0.0052 * ridge(a * 1.6, (y - cos(a) * 0.01) * 62, 3) - 0.002 * nz(a * 6, y * 30, 7); };
    add(sc, 12, CLOTH, { h: 0.0058, w: { chest: 0.6, neck: 0.4 } });
    return L;
  },
  thug() {
    const A = anatomy({ m: 1.04, w: 1.04 }), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o }); const H = headForm({ jaw: 1.05, nose: 1.08 });
    face(add, H, A); add(U(0.02, hand(0)), 4, SKIN, { h: 0.0042, half: 1, w: 0.007 });
    add(disp(off(U(0.03, A.torso, A.glute), 0.008), foldTorso(0.004, 3, 1.05)), 1, CLOTH, { h: 0.0105 });
    cargo(add, A, 2); const bt = boots(A, { top: 0.25, w: 1.04 }); boot3(add, bt, 9, 9, 1);
    // puffed bomber jacket, worn open
    const jb = U(0.045, off(A.torso, 0.031), off(A.armS, 0.025), cap(0.24, 1.43, -0.01, 0.62, 1.43, -0.01, 0.075, 0.056)), open = (x, y, z) => smax(x - 0.026 - max(0, y - 1.22) * 0.2, 0.03 - z, 0.01);
    const jac = disp(sub(cut(cut(jb, (x, y) => 1.075 - y, 0.03), x => x - 0.655, 0.018), open, 0.012), foldArm(0.0075, 8), foldTorso(0.0075, 4, 1.09)); add(jac, 0, CANVAS, { h: 0.0095 });
    add(sub(band(off(A.torso, 0.02), 0.003, (x, y) => y - 1.058, 0.03, 0.01), open, 0.008), 5, RIB, { h: 0.0085 }); add(band(cap(0.6, 1.432, -0.009, 0.72, 1.432, -0.007, 0.047, 0.036), 0, x => x - 0.675, 0.022, 0.008), 5, RIB, { h: 0.007, half: 1 });
    add((x, y, z) => smax(abs(hypot(x, (z + 0.015) * 0.95) - 0.088) - 0.011, abs(y - 1.515 + z * 0.32) - 0.03, 0.01) + (z > 0.06 ? ss(0.045, 0.02, x) * 0.03 : 0), 5, RIB, { h: 0.0075, w: 'chest' });
    // hood of a sweatshirt lying on the shoulders
    add(disp(sub(U(0.03, ell(0, 1.5, -0.105, 0.105, 0.055, 0.062), cap(0.095, 1.5, -0.05, 0.1, 1.487, -0.01, 0.026, 0.02)), ell(0, 1.545, -0.07, 0.078, 0.05, 0.06), 0.012), (x, y, z) => 0.005 * ridge(x * 14, y * 26, z * 18)), 6, CLOTH, { h: 0.0075, w: 'chest' });
    beanie(add, H, 6); bandana(add, H, A, 3); brows(add, H);
    return L;
  },
  striker() {
    const A = anatomy({ m: 0.95, w: 0.95 }), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o }); const H = headForm({ jaw: 0.92, nose: 0.92, brow: 0.9 });
    face(add, H, A);
    const leg = disp(off(U(0.03, A.glute, A.leg, ell(0, 0.965, -0.004, 0.137, 0.1, 0.098), cap(0.106, 0.5, 0, 0.106, 0.2, -0.014, 0.06, 0.05)), 0.009), foldLeg(0.0062, 7, 0.24)); add(cut(cut(leg, (x, y) => y - 1.05), (x, y) => 0.13 - y), 2, CLOTH, { h: 0.01 });
    const bt = boots(A, { top: 0.17, w: 0.96, tread: 0.007 }); boot3(add, bt, 1, 9, 0);
    add((x, y, z) => smax(smax(ell(0.108, 0.335, 0.0, 0.077, 0.14, 0.086)(x, y, z), 0.012 - z, 0.01), -(abs(abs(y - 0.335) - 0.045) - 0.002), 0.002), 7, HARD, { h: 0.006, half: 1, w: 'shL' });
    for (const Y of [0.27, 0.4]) add(band(U(0.02, A.leg, cap(0.106, 0.5, 0, 0.106, 0.2, -0.014, 0.06, 0.05)), 0.021, (x, y) => y - Y, 0.0095), 9, CLOTH, { h: 0.006, half: 1, w: 'shL' });
    // fitted hooded running jacket, long at the back
    const jb = U(0.04, off(A.torso, 0.016), off(A.armS, 0.012), off(U(0.03, ell(0, 0.97, -0.006, 0.142, 0.11, 0.108), A.glute), 0.022)), jac = disp(cut(cut(jb, (x, y, z) => 0.905 + z * 0.3 - y, 0.012), x => x - 0.6, 0.008), foldArm(0.0055, 14), foldTorso(0.0055, 9, 1.06), (x, y, z) => z > 0 ? 0.0035 * ss(0.011, 0.006, x) : 0); add(jac, 0, CLOTH, { h: 0.0095 });
    // forearm wraps
    add((x, y, z) => { const a = Math.atan2(y - 1.433, z + 0.008), d = U(0.01, off(A.armS, 0.007), hand(0.0035))(x, y, z); const t = ((x * 46 + a / 6.283) % 1 + 1) % 1; return smax(d - 0.0028 * (1 - (2 * t - 1) ** 6), abs(x - 0.658) - 0.092, 0.006); }, 1, CLOTH, { h: 0.0052, half: 1, w: 0.012 }); add(hand(0), 4, SKIN, { h: 0.0042, half: 1, w: 0.007 });
    // hood up
    const hO = U(0.05, ell(0, 1.705, -0.022, 0.113, 0.131, 0.13), cap(0, 1.6, -0.03, 0, 1.53, -0.03, 0.098, 0.105), cap(0.06, 1.5, -0.03, 0.09, 1.47, -0.02, 0.05, 0.05)), hole = U(0.03, ell(0, 1.68, 0.12, 0.072, 0.098, 0.12), cap(0, 1.6, 0.1, 0, 1.54, 0.12, 0.052, 0.03));
    add(disp((x, y, z) => { const o = hO(x, y, z); return smax(smax(smax(o, -(o + 0.021), 0.006), -hole(x, y, z), 0.012), 1.47 - y, 0.01); }, (x, y, z) => 0.0055 * ss(1.68, 1.56, y) * ridge(x * 11, y * 24 + z * 10, z * 11) + 0.004 * ss(0.012, 0.0, abs(hole(x, y, z) - 0.012))), 0, CLOTH, { h: 0.0062, w: 'hood' });
    // the beak: a hard respirator with a magpie's bill
    const mk = U(0.016, cut(off(H.solid, 0.009), (x, y, z) => max(y - 1.662 - max(0, 0.03 - x) * 0.35, 1.572 - y, 0.028 - z), 0.008), cap(0, 1.643, 0.088, 0, 1.612, 0.15, 0.026, 0.0075), cap(0, 1.612, 0.15, 0, 1.594, 0.168, 0.0075, 0.003)), seam = (x, y, z) => abs(y - 1.62 + (z - 0.1) * 0.42) - 0.0014;
    add(sub(mk, (x, y, z) => max(seam(x, y, z), 0.085 - z), 0.002), 3, HARD, { h: 0.0042, w: 'head' }); add(U(0.002, (() => { const q = cylZ(0.051, 1.612, 0.079, 0.0185, 0.012, 0.004); return (x, y, z) => q(x, y, z); })(), cylZ(0.051, 1.612, 0.092, 0.012, 0.004, 0.002)), 7, METAL, { h: 0.0042, w: 'head' });
    add(band(H.cran, 0.006, (x, y, z) => y - 1.655 - (0.05 - z) * 0.25, 0.007), 9, CLOTH, { h: 0.006, w: 'head' }); hairCap(add, H); brows(add, H);
    return L;
  },
  gunner() {
    const A = anatomy({ m: 1.02, w: 1.02 }), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o }); const H = headForm({ jaw: 1.02 });
    face(add, H, A); cargo(add, A, 2); const bt = boots(A, { top: 0.27, w: 1.03 }); boot3(add, bt, 9, 9, 1);
    const sh = disp(cut(cut(U(0.04, off(A.torso, 0.013), off(A.armS, 0.014), cap(0.24, 1.434, -0.01, 0.44, 1.434, -0.01, 0.064, 0.054)), (x, y) => 0.985 - y), x => x - 0.665, 0.008), foldArm(0.0068, 21), foldTorso(0.005, 13, 1.02)); add(sh, 0, CANVAS, { h: 0.0095 });
    add(disp(U(0.01, hand(0.003), cut(cap(0.66, 1.433, -0.008, 0.72, 1.432, -0.006, 0.041, 0.035), x => abs(x - 0.692) - 0.02, 0.006)), (x, y, z) => 0), 9, LEATHER, { h: 0.0042, half: 1, w: 0.007 });
    // plate carrier with pouches
    const T = off(A.torso, 0.013), v0 = cut(off(U(0.05, A.torso, ell(0, 1.27, 0, 0.14, 0.17, 0.118)), 0.033), (x, y, z) => max(1.115 - y, y - 1.425 + 0.06 * ss(0.09, 0.03, x), x - 0.142), 0.014); add(v0, 6, CANVAS, { h: 0.0085, w: 'auto' });
    add(band(T, 0.042, x => x - 0.085, 0.024, 0.007), 6, CANVAS, { h: 0.008, clip: (x, y) => 1.38 - y, w: 'auto' });
    const vz = front(v0, 0.0, 1.18), bzv = back(v0, 0, 1.3), pc = []; for (const X of [0.0, 0.058, 0.112]) { const z = front(v0, X, 1.17); pc.push(rbox(X, 1.172, z + 0.013, 0.025, 0.05, 0.017, 0.007, 0, X * 2.2), rbox(X, 1.208, z + 0.017, 0.027, 0.02, 0.018, 0.006, 0, X * 2.2)); }
    add((x, y, z) => { let d = 1; for (const q of pc) d = min(d, q(x, y, z)); return d; }, 8, CANVAS, { h: 0.0052, w: 'chest' }); add(U(0.004, rbox(0, 1.29, bzv - 0.02, 0.1, 0.1, 0.03, 0.02), rbox(0.05, 1.23, bzv - 0.045, 0.04, 0.04, 0.02, 0.008)), 8, CANVAS, { h: 0.007, w: 'chest' });
    add(rbox(0.085, 1.345, front(v0, 0.085, 1.345) + 0.01, 0.02, 0.034, 0.012, 0.005), 9, RUBBER, { h: 0.0055, w: 'chest', one: 1 }); add(cap(0.098, 1.37, front(v0, 0.085, 1.345) + 0.01, 0.102, 1.46, front(v0, 0.085, 1.345) + 0.004, 0.0034), 9, RUBBER, { h: 0.004, w: 'chest', one: 1 });
    add((x, y, z) => { const a = smax(ell(0.108, 0.507, 0.02, 0.077, 0.078, 0.09)(x, y, z), 0.04 - z, 0.01); return a; }, 9, RUBBER, { h: 0.0065, half: 1, w: 'kneeL' });
    // gaiter, cap, goggles, headset
    add(disp(cut(U(0.02, off(H.solid, 0.0085), off(A.neck, 0.013), cap(0, 1.49, -0.012, 0, 1.52, -0.01, 0.086, 0.074)), (x, y, z) => max(y - 1.662 - 0.1 * (0.09 - z) - max(0, 0.02 - x) * 0.4, 1.485 - y), 0.007), (x, y, z) => 0.0045 * ss(1.63, 1.57, y) * ridge(x * 13, y * 34 + z * 8, z * 13)), 3, CLOTH, { h: 0.006, w: 'neckmix' });
    const cp = cut(off(H.cran, 0.012), (x, y, z) => 1.722 - y - 0.12 * max(0, -z), 0.008), brim = (x, y, z) => { const Y = 1.7295 - 3.2 * x * x - (z - 0.08) * 0.16; return smax(smax(abs(y - Y) * 0.9 - 0.0042, hypot(x * 1.02, (z - 0.075) * 0.92) - 0.079, 0.004), 0.055 - z, 0.004); }; add(U(0.004, cp, brim, ell(0, 1.815, -0.012, 0.008, 0.005, 0.008)), 5, CANVAS, { h: 0.0044, w: 'head' });
    const gx = 0.034, lens = ell(gx, 1.686, 0.074, 0.0285, 0.0215, 0.027); add((x, y, z) => smax(smin(smax(lens(x, y, z) - 0.0045, (1 - hypot((x - gx) / 0.0245, (y - 1.686) / 0.0178)) * 0.018, 0.002), rbox(0, 1.689, 0.098, 0.012, 0.005, 0.005, 0.002)(x, y, z), 0.004), 0.058 - z, 0.003), 9, RUBBER, { h: 0.0038, w: 'head' }); add((x, y, z) => smax(lens(x, y, z), 0.07 - z, 0.002), 10, GLASS, { h: 0.0045, w: 'head' }); add(band(H.cran, 0.007, (x, y, z) => y - 1.69, 0.0095), 9, CLOTH, { h: 0.0055, w: 'head' });
    add(U(0.004, cylX(0.09, 1.674, -0.01, 0.034, 0.017, 0.009)), 9, RUBBER, { h: 0.005, w: 'head' }); add(U(0.004, cap(0.098, 1.655, 0.01, 0.07, 1.612, 0.085, 0.0035), cap(0.07, 1.612, 0.085, 0.045, 1.61, 0.1, 0.0055)), 9, RUBBER, { h: 0.004, w: 'head', one: 1 });
    hairCap(add, H); brows(add, H); return L;
  },
  bruiser() {
    const A = anatomy({ m: 1.34, w: 1.34, belly: 0.6, arm: 1.12 }), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o }); const H = headForm({ jaw: 1.2, nose: 1.22, brow: 1.35, heavy: 1 });
    face(add, H, A, 1.1); add(cut(U(0.03, A.armS, A.torso), (x, y) => max(1.2 - y, x - 0.7), 0.004), 4, SKIN, { h: 0.0105 }); add(hand(0.0035), 4, SKIN, { h: 0.0046, half: 1, w: 0.007 });
    add(disp(cut(cut(off(U(0.03, A.torso, A.glute), 0.007), (x, y, z) => y - 1.42 + ss(0.1, 0.0, x) * 0.06 * ss(0, 0.05, z), 0.006), x => x - 0.185, 0.008), foldTorso(0.004, 30, 1.06)), 1, CLOTH, { h: 0.0105 });
    cargo(add, A, 2, 1.12); const bt = boots(A, { top: 0.31, w: 1.16 }); boot3(add, bt, 9, 9, 1);
    const open = (x, y, z) => smax(x - 0.055 - max(0, y - 1.15) * 0.12, 0.04 - z, 0.01), vb = U(0.04, off(A.torso, 0.026), ell(0.17, 1.45, -0.01, 0.075, 0.07, 0.085));
    add(disp(sub(sub(cut(vb, (x, y) => 1.02 - y, 0.014), cap(0.235, 1.43, -0.01, 0.4, 1.43, -0.01, 0.098, 0.1), 0.012), open, 0.01), foldTorso(0.006, 17, 1.05)), 0, LEATHER, { h: 0.0095, w: 'auto' });
    // fur collar
    add((x, y, z) => { const r = hypot(x * 0.8, z + 0.028) - 0.122, h = y - 1.522 + z * 0.5; const d = hypot(r, h) - 0.043; if (d > 0.04) return d; return smax(d - 0.014 * ridge(x * 45, y * 45, z * 45) - 0.006 * nz(x * 95, y * 95, z * 95), 0.062 - x - max(0, 0.055 - z) * 3, 0.012) * 0.6; }, 5, HAIR, { h: 0.0065, w: 'chest' });
    // riveted gauntlets and shoulder plate
    const ga = cap(0.5, 1.435, -0.008, 0.71, 1.433, -0.008, 0.079, 0.052); add((x, y, z) => { const t = ((x - 0.52) * 18 % 1 + 1) % 1; return smax(ga(x, y, z) - 0.004 * ss(0, 0.18, t) * ss(1, 0.9, t), abs(x - 0.61) - 0.085, 0.006); }, 7, METAL, { h: 0.0062, half: 1, w: 'faL' });
    add((x, y, z) => { let d = 1; for (let i = 0; i < 3; i++) for (let k = 0; k < 7; k++) { const a = k * 0.8976, X = 0.547 + i * 0.0556, r = 0.079 - (X - 0.5) * 0.128 + 0.003; d = min(d, hypot(x - X, y - 1.434 - sin(a) * r, z + 0.008 - cos(a) * r) - 0.0075); } return d; }, 5, METAL, { h: 0.0055, half: 1, w: 'faL' });
    const pl = (x, y, z) => { const d = ell(0.2, 1.43, -0.01, 0.125, 0.115, 0.122)(x, y, z), t = ((x - 0.16) * 21 % 1 + 1) % 1; return smax(smax(smax(d - 0.005 * ss(0, 0.2, t), -(d + 0.013), 0.004), 1.44 - y - (x - 0.2) * 0.4, 0.008), 0.15 - x, 0.006); }; add(pl, 7, METAL, { h: 0.0072, w: 'uaL', one: 1 });
    add(band(off(A.trunk, 0.012), 0.014, (x, y, z) => y - 0.995 + z * 0.12, 0.03), 9, LEATHER, { h: 0.0075, w: 'auto' }); const bz = front(A.trunk, 0, 0.99); add(sub(rbox(0, 0.985, bz + 0.03, 0.055, 0.037, 0.009, 0.007), rbox(0, 0.985, bz + 0.04, 0.036, 0.02, 0.008, 0.004), 0.002), 7, METAL, { h: 0.0055, w: 'hips' });
    // beard and crest
    add((x, y, z) => { const d = H.solid(x, y, z) - 0.001 - 0.011 * ss(1.662, 1.622, y); if (d > 0.04) return d; let e = smax(d, y - 1.648 + ss(0.055, 0.03, x) * 0.018 - 0.012 * ss(0.022, 0.0, x) * 0, 0.01); e = smin(e, ell(0, 1.565, 0.062, 0.04, 0.045, 0.032)(x, y, z), 0.03); e = smax(e, 0.0 - z + 0.004, 0.012); e = smax(e, -ell(0, 1.621, 0.1, 0.027, 0.0125, 0.045)(x, y, z), 0.006); return (e - 0.006 * ridge(x * 42, y * 16, z * 42) - 0.002 * nz(x * 120, y * 40, z * 120)) * 0.75; }, 8, HAIR, { h: 0.0046, w: 'head' });
    add((x, y, z) => { const c = H.cran(x, y, z), hgt = 0.04 * ss(-0.11, -0.02, z) * ss(0.092, 0.03, z) + 0.004; return (smax(smax(c - hgt - 0.006 * ridge(x * 30, y * 22, z * 52), x - 0.0185 + max(0, c) * 0.22, 0.008), 1.72 - y - 0.9 * max(0, -z - 0.03), 0.01)) * 0.8; }, 8, HAIR, { h: 0.0048, w: 'head' }); brows(add, H, 1.4);
    return L;
  },
};
Object.assign(CAST, {
  cit0() { const A = anatomy({ m: 0.95, w: 0.97, belly: 0.25 }), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o }), H = headForm(); face(add, H, A); add(U(0.02, hand(0), cut(A.armS, x => 0.36 - x)), 4, SKIN, { h: 0.007, half: 1, w: 0.012 }); hairCap(add, H); brows(add, H);
    add(disp(cut(cut(U(0.04, off(A.torso, 0.016), off(A.armS, 0.02), off(ell(0, 0.98, -0.01, 0.145, 0.11, 0.108), 0.03)), (x, y) => 0.9 - y, 0.01), x => x - 0.4, 0.008), foldArm(0.005, 2), foldTorso(0.006, 4, 1.05)), 0, CLOTH, { h: 0.0105 });
    cargoless(add, A, 2, 0.012); const b = boots(A, { top: 0.13 }); add(b.up, 5, CANVAS, { h: 0.0085, half: 1 }); add(b.sole, 1, RUBBER, { h: 0.0075, half: 1, w: 'ftL' }); return L; },
  cit1() { const A = anatomy({ m: 0.84, w: 0.85 }), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o }), H = headForm({ jaw: 0.84, nose: 0.82, brow: 0.75 }); face(add, H, A); add(hand(-0.0008), 4, SKIN, { h: 0.007, half: 1, w: 0.012 }); brows(add, H, 0.7);
    add((x, y, z) => { const d = min(H.cran(x, y, z) - 0.014, cap(0.03, 1.7, -0.05, 0.045, 1.47, -0.075, 0.062, 0.045)(x, y, z)), f = smax(d, smax(z - 0.045 + ss(1.72, 1.78, y) * -0.07, 1.4 - y, 0.01), 0.012); return (smin(d, f, 0.01), f) - 0.003 * ridge(x * 34, y * 7, z * 34); }, 8, HAIR, { h: 0.0075, w: 'hood' });
    const co = U(0.05, off(A.torso, 0.024), off(A.armS, 0.02), cap(0, 1.1, 0, 0, 0.66, 0, 0.13, 0.215, 0.92), ell(0.055, 1.33, 0.075, 0.055, 0.05, 0.045)); add(disp(cut(cut(co, (x, y) => 0.7 - y, 0.01), x => x - 0.67, 0.008), foldArm(0.005, 5), foldTorso(0.006, 8, 1.08), (x, y, z) => 0.004 * ss(1.0, 0.7, y) * nz(Math.atan2(x, z) * 4, y * 2, 3) + (z > 0 ? 0.004 * ss(0.03, 0.02, x) : 0)), 0, CANVAS, { h: 0.0105, w: 0.045 });
    add(band(U(0.03, off(A.torso, 0.024)), 0.009, (x, y) => y - 1.09, 0.018), 9, LEATHER, { h: 0.0085 }); add((x, y, z) => smax(abs(hypot(x, z + 0.012) - 0.082) - 0.013, abs(y - 1.5 + z * 0.3) - 0.032, 0.012), 0, CANVAS, { h: 0.0085, w: 'chest' });
    add(cut(off(U(0.02, A.leg, A.glute), 0.004), (x, y) => y - 0.95), 2, CLOTH, { h: 0.0105 }); const b = boots(A, { top: 0.38, w: 1.04 }); add(b.up, 9, LEATHER, { h: 0.0085, half: 1 }); add(b.sole, 9, RUBBER, { h: 0.0085, half: 1, w: 'ftL' }); return L; },
  // The Concept: a bare white figure with no face; the scratches are painted by the shader
  blank() { const A = anatomy({ m: 0.9, w: 0.95 }), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o });
    const head = U(0.03, ell(0, 1.716, -0.012, 0.0765, 0.09, 0.095), ell(0, 1.735, 0.03, 0.06, 0.05, 0.055), ell(0, 1.655, 0.02, 0.06, 0.082, 0.066), ell(0, 1.612, 0.042, 0.032, 0.032, 0.034)), foot = U(0.03, ell(0.108, 0.036, 0.05, 0.041, 0.034, 0.112), cap(0.105, 0.2, -0.018, 0.105, 0.05, -0.018, 0.034, 0.036));
    add(cut(U(0.045, A.trunk, A.neck, A.armS, ell(0, 1.325, 0.024, 0.136, 0.15, 0.092), ell(0, 1.12, 0.0, 0.118, 0.17, 0.088)), (x, y) => max(y - 1.56, x - 0.69), 0.002), 0, CLOTH, { h: 0.0092 });
    add((x, y, z) => smin(head(x, y, z), smax(A.neck(x, y, z), 1.48 - y, 0.01), 0.022), 0, CLOTH, { h: 0.0062, w: 'headskin' }); add(hand(0), 0, CLOTH, { h: 0.0068, half: 1, w: 0.012 }); add(foot, 0, CLOTH, { h: 0.0075, half: 1 }); return L; },
  // the Anormal Family: one suit pattern cut for four very different people
  tome() { return family({ m: 1.22, w: 1.16, belly: 0.3, arm: 1.08 }, { jaw: 1.12, nose: 1.15, heavy: 0.6 }, 1.25, (add, H) => { hairCap(add, H); add((x, y, z) => { const d = H.solid(x, y, z) - 0.009 - 0.0025 * ridge(x * 42, y * 24, z * 42); return smax(smax(d, y - 1.648 + 0.35 * max(0, 0.05 - z), 0.006), smax(-0.012 - z, 0.0085 - hypot(x * 0.55, (y - 1.621) * 1.5), 0.004), 0.005); }, 8, HAIR, { h: 0.0048, w: 'head' }); }); },
  ines() { return family({ m: 0.85, w: 0.86, bust: 1 }, { jaw: 0.84, nose: 0.82, brow: 0.75 }, 0.7, (add, H) => add((x, y, z) => { const d = min(H.cran(x, y, z) - 0.015, cap(0.03, 1.7, -0.05, 0.05, 1.45, -0.075, 0.064, 0.05)(x, y, z)); return smax(d, smax(z - 0.045 + ss(1.72, 1.78, y) * -0.07, 1.385 - y, 0.01), 0.012) - 0.0035 * ridge(x * 34, y * 7, z * 34); }, 8, HAIR, { h: 0.0068, w: 'hood' })); },
  lina() { return family({ m: 0.92, w: 0.94, belly: 0.75, arm: 0.92, bust: 1.1 }, { jaw: 0.95, nose: 1.08, brow: 0.8 }, 0.8, (add, H) => { hairCap(add, H); add((x, y, z) => ell(0, 1.785, -0.085, 0.044, 0.04, 0.042)(x, y, z) - 0.003 * ridge(x * 60 + y * 20, y * 40, z * 50), 8, HAIR, { h: 0.0055, w: 'head' }); add(ring(EX, EY, 0.098, 0.0185, 0.0018), 7, METAL, { h: 0.0026, half: 1, w: 'head' }); add(cap(0, 1.688, 0.103, 0.014, 1.687, 0.099, 0.0018, 0.0018), 7, METAL, { h: 0.0026, w: 'head' }); }); },
  bento() { return family({ m: 0.86, w: 0.86 }, { jaw: 0.9, nose: 0.78, brow: 0.8 }, 0.9, (add, H) => { add((x, y, z) => { const d = H.cran(x, y, z) - 0.014 - 0.011 * ridge(x * 26, y * 20, z * 26); return smax(d, 1.728 - y - 1.0 * max(0, 0.02 - z), 0.008); }, 8, HAIR, { h: 0.006, w: 'head' }); }); },
  cit2() { const A = anatomy({ m: 0.92, w: 0.93 }), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o }), H = headForm({ jaw: 0.95, nose: 1.1 }); face(add, H, A); add(hand(0), 4, SKIN, { h: 0.007, half: 1, w: 0.012 }); brows(add, H); beanie(add, H, 6);
    add(disp(cut(cut(U(0.045, off(A.torso, 0.025), off(A.armS, 0.021), off(ell(0, 0.98, -0.01, 0.145, 0.11, 0.108), 0.034)), (x, y) => 0.92 - y, 0.014), x => x - 0.68, 0.01), foldArm(0.007, 12), foldTorso(0.007, 14, 1.0)), 0, CLOTH, { h: 0.0105 });
    add(disp(sub(U(0.03, ell(0, 1.5, -0.105, 0.105, 0.055, 0.062), cap(0.095, 1.5, -0.05, 0.03, 1.47, 0.085, 0.028, 0.02)), ell(0, 1.545, -0.07, 0.078, 0.05, 0.06), 0.012), (x, y, z) => 0.004 * ridge(x * 14, y * 26, z * 18)), 0, CLOTH, { h: 0.0095, w: 'chest' });
    add(U(0.01, rbox(0, 1.27, -0.2, 0.13, 0.19, 0.075, 0.05), rbox(0, 1.2, -0.27, 0.09, 0.09, 0.03, 0.022)), 5, CANVAS, { h: 0.0125, w: 'chest' }); add(band(off(A.torso, 0.025), 0.012, x => x - 0.095, 0.018), 5, CANVAS, { h: 0.0085, clip: (x, y) => 1.16 - y });
    cargoless(add, A, 2, 0.02); const b = boots(A, { top: 0.15, w: 1.04 }); add(b.up, 1, CANVAS, { h: 0.0085, half: 1 }); add(b.sole, 1, RUBBER, { h: 0.0075, half: 1, w: 'ftL' }); return L; },
});
function cargoless(add, A, c, o) { add(disp(cut(cut(U(0.03, off(U(0.03, A.glute, A.leg, ell(0, 0.965, -0.004, 0.137, 0.1, 0.1)), o), cap(0.107, 0.6, 0, 0.107, 0.12, -0.012, 0.06 + o * 0.4, 0.058 + o * 0.4)), (x, y) => y - 1.04, 0.008), (x, y) => 0.075 - y, 0.01), foldLeg(0.007, 5, 0.16)), c, CANVAS, { h: 0.0105 }); }
function family(body, headO, k, hair) {
  const A = anatomy(body), L = [], add = (f, c, t, o = {}) => L.push({ f, c, t, ...o }), H = headForm(headO); face(add, H, A); hair(add, H); brows(add, H, k);
  const suit = disp(cut(cut(body.bust ? U(0.04, A.all, ell(0.055, 1.325, 0.07, 0.056 * body.bust, 0.052, 0.045), ell(0.045, 0.945, -0.02, 0.115, 0.1, 0.095)) : A.all, x => x - 0.675, 0.004), (x, y) => y - 1.525, 0.004), foldLeg(0.0028, 3, 0.4), foldArm(0.0022, 6)); add(off(suit, 0.005), 0, CANVAS, { h: 0.0092 });
  add((x, y, z) => smax(abs(A.neck(x, y, z) - 0.008) - 0.006, abs(y - 1.522) - 0.02, 0.006), 1, CANVAS, { h: 0.0058, w: 'chest' });
  add(off(hand(0.002), 0), 5, LEATHER, { h: 0.007, half: 1, w: 0.012 }); add(band(A.armS, 0.013, x => x - 0.648, 0.026), 1, RUBBER, { h: 0.0062 });
  add(band(U(0.03, A.torso, A.glute, A.leg), 0.014, (x, y) => y - 1.0, 0.022), 9, LEATHER, { h: 0.0075 }); add(rbox(0, 1.0, 0.112 + (body.belly || 0) * 0.045, 0.034, 0.025, 0.014, 0.006), 7, METAL, { h: 0.0055, w: 'hips' });
  const b = boots(A, { top: 0.34, w: 1.02 }); add(b.up, 5, LEATHER, { h: 0.0078, half: 1 }); add(b.sole, 9, RUBBER, { h: 0.0068, half: 1, w: 'ftL' }); return L;
}
function smaxF(a, b, k) { return (x, y, z) => smax(a(x, y, z), b(x, y, z), k); }
function face(add, H, A, n = 1) {
  add((x, y, z) => { const h = H.f(x, y, z); return h > 0.06 && y > 1.7 ? h : smin(h, smax(A.neck(x, y, z), 1.45 - y, 0.01), 0.022); }, 4, SKIN, { h: 0.0034, w: 'headskin' }); add(H.eye, 13, EYE, { h: 0.0034, half: 1, w: 'head' });
}
function brows(add, H, k = 1) { add((x, y, z) => { const b = cap(0.0115, 1.6975, 0.0865, 0.034, 1.7055, 0.078, 0.0042 * k, 0.0036 * k)(x, y, z), c = cap(0.034, 1.7055, 0.078, 0.05, 1.7, 0.062, 0.0036 * k, 0.0018)(x, y, z); return smax(smin(b, c, 0.003), H.solid(x, y, z) - 0.0032 * k, 0.002); }, 8, HAIR, { h: 0.003, w: 'head' }); }
function hairCap(add, H) { add((x, y, z) => { const d = H.cran(x, y, z) - 0.006 - 0.002 * ridge(x * 40, y * 18, z * 40); return smax(d, 1.735 - y - 1.1 * max(0, 0.03 - z), 0.008); }, 8, HAIR, { h: 0.0062, w: 'head' }); }
function beanie(add, H, c) {
  const e = z => 1.708 - 0.18 * max(0, 0.02 - z); add(disp(cut(U(0.03, off(H.cran, 0.011), ell(0, 1.785, -0.03, 0.062, 0.045, 0.068)), (x, y, z) => e(z) - y, 0.006), (x, y, z) => 0.0035 * nz(x * 26, y * 20, z * 26)), c, RIB, { h: 0.0055, w: 'head' });
  add(cut(band(H.cran, 0.0165, (x, y, z) => y - e(z) - 0.017, 0.0195, 0.008), () => -1), c, RIB, { h: 0.0052, w: 'head' });
}
function bandana(add, H, A, c) {
  const b = U(0.02, off(H.solid, 0.0075), off(A.neck, 0.011), cap(0, 1.585, 0.05, 0, 1.51, 0.052, 0.05, 0.022));
  add(disp(cut(b, (x, y, z) => max(y - 1.664 - 0.12 * (0.085 - z) - max(0, 0.022 - x) * 0.35, 1.5 - y + max(0, 0.06 - z) * 0.55), 0.006), (x, y, z) => 0.0052 * ss(1.655, 1.6, y) * ridge(x * 15, y * 30 - x * 20, z * 12)), c, CLOTH, { h: 0.0052, w: 'neckmix' });
  add(U(0.008, ell(0, 1.655, -0.112, 0.018, 0.014, 0.014), cap(0.008, 1.65, -0.115, 0.03, 1.585, -0.125, 0.009, 0.014, 0.6)), c, CLOTH, { h: 0.0055, w: 'head' });
}
function cargo(add, A, c, w = 1) {
  const b = U(0.035, off(U(0.03, A.glute, A.leg, ell(0, 0.965, -0.004, 0.137 * w, 0.1, 0.1)), 0.013), cap(0.107, 0.8, -0.004, 0.109, 0.28, -0.01, 0.092 * w, 0.071 * w), ell(0.108, 0.285, -0.012, 0.079 * w, 0.055, 0.082 * w));
  const p = disp(cut(cut(b, (x, y) => y - 1.055, 0.008), (x, y) => 0.215 - y, 0.012), foldLeg(0.0088, 5, 0.3), (x, y, z) => 0.0022 * ss(0.0035, 0.0015, abs(x - 0.108)) * 0); add(p, c, CANVAS, { h: 0.0095 });
  const X = 0.108 + 0.093 * w; add(U(0.004, rbox(X, 0.7, -0.008, 0.014, 0.068, 0.054, 0.01, 0, 0, 0.05), rbox(X + 0.004, 0.75, -0.008, 0.015, 0.02, 0.057, 0.007, 0, 0, 0.05)), c, CANVAS, { h: 0.0065, half: 1, w: 'thL' });
  add(band(U(0.03, off(A.trunk, 0.013), b), 0.007, (x, y) => y - 1.035, 0.016), 9, LEATHER, { h: 0.0075, w: 'auto' });
}
function boot3(add, bt, c, s, lace) { add(bt.up, c, LEATHER, { h: 0.0072, half: 1 }); add(bt.sole, lace ? 9 : 5, RUBBER, { h: 0.0052, half: 1, w: 'ftL' }); add(bt.toe, c, RUBBER, { h: 0.0065, half: 1, w: 'ftL' }); if (bt.lace) add(bt.lace, 1, CLOTH, { h: 0.0036, half: 1 }); }

/* ---------- skinning ---------- */
const BW = [ // capsules that own the flesh round each bone
  ['hips', cap(-0.09, 0.96, 0, 0.09, 0.96, 0, 0.09)], ['spine', cap(0, 1.07, 0, 0, 1.18, 0, 0.11)], ['chest', cap(-0.08, 1.33, 0, 0.08, 1.33, 0, 0.12)], ['chest', cap(-0.12, 1.42, -0.01, 0.12, 1.42, -0.01, 0.07)], ['neck', cap(0, 1.5, -0.01, 0, 1.57, 0, 0.055)], ['head', cap(0, 1.64, 0.01, 0, 1.72, 0, 0.09)],
  ['uaL', cap(0.21, 1.435, -0.01, 0.43, 1.435, -0.01, 0.055, 0.045)], ['faL', cap(0.475, 1.435, -0.01, 0.685, 1.434, -0.008, 0.045, 0.034)], ['haL', cap(0.725, 1.43, 0, 0.768, 1.43, 0, 0.022)],
  ...FING.flatMap(([x, z, l, s]) => [['fiL', cap(x + 0.006, 1.431, z, x + l * 0.45, 1.43, z + s * 0.6, 0.009)], ['fjL', cap(x + l * 0.6, 1.43, z + s * 0.7, x + l, 1.427, z + s, 0.009)]]), ['tbL', cap(0.742, 1.42, 0.047, 0.797, 1.414, 0.07, 0.011)],
  ['thL', cap(0.1, 0.88, 0, 0.105, 0.55, 0.006, 0.085, 0.055)], ['shL', cap(0.105, 0.455, 0.008, 0.105, 0.13, -0.014, 0.052, 0.04)], ['ftL', cap(0.107, 0.06, -0.04, 0.112, 0.045, 0.13, 0.045)],
];
const RT = n => n.endsWith('L') ? n.slice(0, -1) + 'R' : n;
function weights(L, x, y, z) {
  const a = abs(x), w = L.w, o = {};
  if (typeof w === 'string' && w !== 'auto') {
    if (w === 'headskin' || w === 'neckmix') { const t = ss(1.55, 1.635, y + (z > 0 ? z * 0.5 : z * -0.1)), c = ss(1.54, 1.47, y); o.head = t; o.neck = (1 - t) * (1 - c); o.chest = (1 - t) * c; }
    else if (w === 'hood') { const t = ss(1.53, 1.65, y); o.head = t; o.chest = ss(1.56, 1.48, y); o.neck = max(0, 1 - o.head - o.chest); }
    else if (w === 'kneeL') { o.shL = 0.5; o.thL = 0.5; }
    else o[w] = 1;
  } else if (typeof w === 'object') Object.assign(o, w);
  else {
    const k = typeof w === 'number' ? w : 0.021; let m = 1; const d = BW.map(([n, f]) => { const e = f(a, y, z); m = min(m, e); return e; });
    BW.forEach(([n], i) => { o[n] = max(o[n] || 0, exp(-(d[i] - m) / k)); });
    if (y > 1.2 || a > 0.3) o.thL = o.shL = o.ftL = o.hips = y > 1.2 ? 0 : o.hips; if (a > 0.24 && y > 1.2) o.chest = o.chest * ss(0.3, 0.24, a), o.spine = 0;
  }
  const r = {}; for (const n in o) { const v = o[n]; if (!(v > 0.004)) continue; if (!n.endsWith('L')) r[n] = v; else { const s = L.one || a > 0.03 ? (x >= 0 ? 1 : 0) : ss(-0.03, 0.03, x); if (s > 0) r[n] = v * s; if (s < 1) r[RT(n)] = v * (1 - s); } }
  const t = Object.entries(r).sort((p, q) => q[1] - p[1]).slice(0, 4), S = t.reduce((p, q) => p + q[1], 0); return t.map(([n, v]) => [NAMES.indexOf(n), v / S]);
}

/* ---------- meshing: surface nets over only the blocks the surface passes through ---------- */
function meshLayer(L, hs, all) {
  const h = L.h * (L.w === 'headskin' || L.t === EYE || L.w === 0.007 ? (hs < 2 ? 1 : hs > 3 ? hs * 0.55 : hs * 0.8) : hs), one = L.half || L.one, f0 = L.clip ? (x, y, z) => smax(L.f(x, y, z), L.clip(x, y, z), 0.005) : L.f, f = one ? f0 : (x, y, z) => f0(abs(x), y, z), B = 6;
  // bounds by coarse probing
  const X0 = one ? -0.03 : -0.93, X1 = 0.93, Y0 = -0.03, Y1 = 1.9, Z0 = -0.27, Z1 = 0.27, nx = Math.ceil((X1 - X0) / h / B) * B, ny = Math.ceil((Y1 - Y0) / h / B) * B, nzz = Math.ceil((Z1 - Z0) / h / B) * B;
  const F = new Map(), sx = nx + 1, sy = ny + 1, key = (i, j, k) => i + sx * (j + sy * k), R = B * h * 0.87 * 1.5 + 0.004, act = [];
  for (let k = 0; k < nzz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) if (abs(f(X0 + (i + B / 2) * h, Y0 + (j + B / 2) * h, Z0 + (k + B / 2) * h)) < R) act.push(i, j, k);
  const val = (i, j, k) => { const q = key(i, j, k); let v = F.get(q); if (v === undefined) { v = f(X0 + i * h, Y0 + j * h, Z0 + k * h); F.set(q, v); } return v; };
  const V = [], idx = new Map(), E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], cells = [], c = new Float64Array(8);
  for (let a = 0; a < act.length; a += 3) for (let k = act[a + 2]; k < act[a + 2] + B; k++) for (let j = act[a + 1]; j < act[a + 1] + B; j++) for (let i = act[a]; i < act[a] + B; i++) {
    let m = 0; for (let q = 0; q < 8; q++) if ((c[q] = val(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))) < 0) m |= 1 << q; if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [p, e] of E) if ((c[p] < 0) !== (c[e] < 0)) { const t = c[p] / (c[p] - c[e]); x += (p & 1) + ((e & 1) - (p & 1)) * t; y += ((p >> 1) & 1) + (((e >> 1) & 1) - ((p >> 1) & 1)) * t; z += (p >> 2) + ((e >> 2) - (p >> 2)) * t; n++; }
    idx.set(key(i, j, k), V.length / 3); V.push(X0 + (i + x / n) * h, Y0 + (j + y / n) * h, Z0 + (k + z / n) * h); cells.push(i, j, k);
  }
  const g = (x, y, z, e) => { const a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), d = f(x, y, z + e) - f(x, y, z - e), l = hypot(a, b, d) || 1; return [a / l, b / l, d / l]; };
  // pull each vertex onto the true surface
  for (let i = 0; i < V.length; i += 3) { const d = f(V[i], V[i + 1], V[i + 2]), n = g(V[i], V[i + 1], V[i + 2], h * 0.3), s = clamp(d, -h * 0.4, h * 0.4) * 0.8; V[i] -= n[0] * s; V[i + 1] -= n[1] * s; V[i + 2] -= n[2] * s; }
  let I = []; const G = (i, j, k) => idx.get(key(i, j, k)), quad = (a, b, c2, d, fl) => { if (a === undefined || b === undefined || c2 === undefined || d === undefined) return; fl ? I.push(a, b, c2, a, c2, d) : I.push(a, c2, b, a, d, c2); };
  for (let q = 0; q < cells.length; q += 3) { const i = cells[q], j = cells[q + 1], k = cells[q + 2], s = val(i, j, k) < 0;
    if (s !== val(i + 1, j, k) < 0) quad(G(i, j - 1, k - 1), G(i, j, k - 1), G(i, j, k), G(i, j - 1, k), s); if (s !== val(i, j + 1, k) < 0) quad(G(i - 1, j, k - 1), G(i - 1, j, k), G(i, j, k), G(i, j, k - 1), s); if (s !== val(i, j, k + 1) < 0) quad(G(i - 1, j - 1, k), G(i, j - 1, k), G(i, j, k), G(i - 1, j, k), s); }
  // throw away what other layers hide
  const nV = V.length / 3, hid = new Uint8Array(nV), N = []; const others = all.filter(o => o !== L);
  for (let i = 0; i < nV; i++) { const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2]; for (const o of others) if (o.g(x, y, z) < (L.t === EYE ? -0.02 : -0.0085)) { hid[i] = 1; break; } }
  const T = []; for (let i = 0; i < I.length; i += 3) if (!(hid[I[i]] && hid[I[i + 1]] && hid[I[i + 2]])) T.push(I[i], I[i + 1], I[i + 2]);
  const map = new Int32Array(nV).fill(-1), P = [], NN = [], AO = [], CV = [], W = []; let c0 = 0; I = [];
  const union = (x, y, z) => { let d = 1; for (const o of all) { if (o.t === EYE) continue; const e = o.g(x, y, z); if (e < d) d = e; } return d; };
  for (const v of T) { if (map[v] < 0) { map[v] = c0++; const x = V[v * 3], y = V[v * 3 + 1], z = V[v * 3 + 2], n = g(x, y, z, max(0.0009, h * 0.28)); P.push(x, y, z); NN.push(...n);
      let o = 0, tw = 0; for (const [s, w] of [[0.006, 1], [0.014, 0.9], [0.03, 0.75], [0.06, 0.5]]) { o += clamp(union(x + n[0] * s, y + n[1] * s, z + n[2] * s) / s, 0, 1) * w; tw += w; } AO.push(o / tw);
      const e = 0.0045; let cv = f(x, y, z) * -6; for (const [a, b, d] of [[e, 0, 0], [-e, 0, 0], [0, e, 0], [0, -e, 0], [0, 0, e], [0, 0, -e]]) cv += f(x + a, y + b, z + d); CV.push(clamp(0.5 + cv / e * 0.13, 0, 1)); W.push(weights(L, x, y, z)); }
    I.push(map[v]); }
  return { P, N: NN, AO, CV, W, I, c: L.c, t: L.t, mirror: L.half };
}
function build(name, hs) {
  const L = CAST[name](); for (const l of L) { const q = l.clip ? (x, y, z) => smax(l.f(x, y, z), l.clip(x, y, z), 0.005) : l.f; l.g = l.one ? q : (x, y, z) => q(abs(x), y, z); }
  const P = [], N = [], M = [], SI = [], SW = [], I = [], rep = [];
  for (const l of L) { const m = meshLayer(l, hs, L), n = m.P.length / 3; rep.push(`${l.c}/${l.t}:${n}`);
    for (const s of m.mirror ? [1, -1] : [1]) { const b = P.length / 3; for (let i = 0; i < n; i++) { P.push(m.P[i * 3] * s, m.P[i * 3 + 1], m.P[i * 3 + 2]); N.push(m.N[i * 3] * s, m.N[i * 3 + 1], m.N[i * 3 + 2]); M.push(m.c, m.t, Math.round(m.AO[i] * 255), Math.round(m.CV[i] * 255));
        const w = m.W[i].map(([q, v]) => [s < 0 ? NAMES.indexOf(RT(NAMES[q])) : q, v]); let r = 255; for (let q = 0; q < 4; q++) { SI.push(w[q]?.[0] ?? 0); const v = Math.round((w[q]?.[1] ?? 0) * 255); SW.push(v); r -= v; } SW[SW.length - 4] += r; }
      for (let i = 0; i < m.I.length; i += 3) s > 0 ? I.push(b + m.I[i], b + m.I[i + 1], b + m.I[i + 2]) : I.push(b + m.I[i], b + m.I[i + 2], b + m.I[i + 1]); } }
  // order vertices by first use, then delta-code each stream so it packs small
  const n = P.length / 3, map = new Int32Array(n).fill(-1), ord = []; for (const v of I) if (map[v] < 0) { map[v] = ord.length; ord.push(v); }
  const k = ord.length, tri = I.length, buf = Buffer.alloc(k * 6 + k * 3 + k * 4 + k * 8 + tri * 4); let o = 0; const q = (v, a) => Math.round((v - a) / 2 * 65535);
  for (let a = 0; a < 3; a++) { let p = 0; const st = []; for (const v of ord) { const e = q(P[v * 3 + a], [-1, -0.05, -1][a]); st.push((e - p) & 65535); p = e; } for (const e of st) buf[o++] = e & 255; for (const e of st) buf[o++] = e >> 8; }
  const s8 = (A, w, a, f) => { let p = 0; for (const v of ord) { const e = f(A[v * w + a]) & 255; buf[o++] = (e - p) & 255; p = e; } };
  for (let a = 0; a < 3; a++) s8(N, 3, a, v => Math.round(v * 127)); for (let a = 0; a < 4; a++) s8(M, 4, a, v => v); for (let a = 0; a < 4; a++) s8(SI, 4, a, v => v); for (let a = 0; a < 4; a++) s8(SW, 4, a, v => v);
  let p = 0; const st = []; for (const v of I) { const e = map[v]; const d = e - p; st.push(((d << 1) ^ (d >> 31)) >>> 0); p = e; } for (let b = 0; b < 4; b++) for (const e of st) buf[o++] = (e >>> (8 * b)) & 255;
  return { name, hs, n: k, i: tri, z: zlib.gzipSync(buf, { level: 9 }).toString('base64'), rep: rep.join(' ') };
}

if (!isMainThread) parentPort.postMessage(build(workerData.name, workerData.hs));
else if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../js/bodies.js'), only = process.argv.slice(2), data = fs.existsSync(out) ? (await import(out)).BODIES : {}, t0 = Date.now();
  const jobs = Object.keys(CAST).filter(k => !only.length || only.includes(k)).flatMap(k => k.startsWith('cit') ? [[k, 3.5]] : k === 'blank' ? [[k, 1.4], [k, 2.9]] : ['tome', 'ines', 'lina', 'bento'].includes(k) ? [[k, 1.75], [k, 3.2]] : k === 'kite' ? [[k, 1.2], [k, 2.4]] : [[k, 1.35], [k, 2.7]]); let at = 0;
  await Promise.all([0, 1, 2, 3].map(async () => { while (at < jobs.length) { const [name, hs] = jobs[at++]; const r = await new Promise((ok, no) => new Worker(fileURLToPath(import.meta.url), { workerData: { name, hs } }).on('message', ok).on('error', no)); data[name + (hs > 2 ? '1' : '0')] = { n: r.n, i: r.i, z: r.z }; console.log(name, hs, 'verts', r.n, 'tris', r.i / 3, (r.z.length / 1024 | 0) + 'KB', hs === 1 ? r.rep : ''); } }));
  fs.writeFileSync(out, '// Generated by tools/sculpt.mjs. Do not edit by hand.\nexport const BODIES = ' + JSON.stringify(data) + ';\n'); console.log('done', ((Date.now() - t0) / 1000).toFixed(1) + 's', (fs.statSync(out).size / 1e6).toFixed(2) + 'MB');
}
