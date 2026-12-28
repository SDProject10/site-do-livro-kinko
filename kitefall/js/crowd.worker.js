// City life on spare CPU cores: pedestrians, traffic, and a flock of birds.
let kind, D, seed;
const h = n => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
let peds, cars, birds, grid;
function initPeds(n, id) {
  const B = D.blocks; peds = { n, b: new Uint16Array(n), s: new Float32Array(n), v: new Float32Array(n), o: new Float32Array(n), ph: new Float32Array(n), x: new Float32Array(n), z: new Float32Array(n), dx: new Float32Array(n), dz: new Float32Array(n), id: new Uint32Array(n) };
  for (let i = 0; i < n; i++) { const q = i + id * 100003; peds.id[i] = q; peds.b[i] = Math.floor(h(q) * B.length); peds.s[i] = h(q + 0.3) * 400; peds.v[i] = (h(q + 0.6) < 0.5 ? -1 : 1) * (1 + h(q + 0.9) * 0.9); peds.o[i] = 1.3 + h(q + 0.1) * 2.6; peds.ph[i] = h(q + 0.7) * 6; }
}
function stepPeds(dt, px, py, pz, r) {
  const P = peds, B = D.blocks, C = 6; grid = new Map();
  const near = []; 
  for (let i = 0; i < P.n; i++) {
    const b = B[P.b[i]], w = b[1] - b[0], d = b[3] - b[2], per = 2 * (w + d);
    P.s[i] = (P.s[i] + P.v[i] * dt + per) % per; P.ph[i] += Math.abs(P.v[i]) * dt * 4.2;
    let s = P.s[i], o = P.o[i], x, z, dx, dz;
    if (s < w) { x = b[0] + s; z = b[2] + o; dx = 1; dz = 0; } else if ((s -= w) < d) { x = b[1] - o; z = b[2] + s; dx = 0; dz = 1; } else if ((s -= d) < w) { x = b[1] - s; z = b[3] - o; dx = -1; dz = 0; } else { s -= w; x = b[0] + o; z = b[3] - s; dx = 0; dz = -1; }
    x = Math.max(b[0] + o, Math.min(b[1] - o, x)); z = Math.max(b[2] + o, Math.min(b[3] - o, z));
    if (P.v[i] < 0) { dx = -dx; dz = -dz; }
    P.x[i] = x; P.z[i] = z; P.dx[i] = dx; P.dz[i] = dz;
    const k = ((x / C) | 0) * 4096 + ((z / C) | 0); let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(i);
    if (Math.abs(x - px) < r && Math.abs(z - pz) < r) near.push(i);
  }
  // real neighbour avoidance: step aside for whoever is coming
  for (const l of grid.values()) for (let a = 0; a < l.length; a++) for (let c = a + 1; c < l.length; c++) {
    const i = l[a], j = l[c], dx = P.x[i] - P.x[j], dz = P.z[i] - P.z[j], q = dx * dx + dz * dz;
    if (q < 1.1) { const m = (1.1 - q) * dt * 1.4, s = P.o[i] > P.o[j] ? 1 : -1; P.o[i] = Math.min(4.1, Math.max(1, P.o[i] + s * m)); P.o[j] = Math.min(4.1, Math.max(1, P.o[j] - s * m)); }
  }
  const out = new Float32Array(near.length * 6);
  near.forEach((i, k) => {
    let x = P.x[i], z = P.z[i]; const ex = x - px, ez = z - pz, e = Math.hypot(ex, ez), scare = py < 4 ? Math.max(0, 3.5 - e) : 0; if (scare) { x += (ex / (e || 1)) * scare * 0.5; z += (ez / (e || 1)) * scare * 0.5; }
    out[k * 6] = x; out[k * 6 + 1] = z; out[k * 6 + 2] = P.dx[i]; out[k * 6 + 3] = P.dz[i]; out[k * 6 + 4] = P.ph[i]; out[k * 6 + 5] = P.id[i] % 9973;
  });
  return out;
}
// ty: 0 sedan, 1 suv, 2 coupe, 3 van, 4 truck, 5 bus; livery 1 taxi, 2 police
function kindOf(q) { const a = h(q + 0.2), b = h(q + 0.35); const ty = a < 0.05 ? 5 : a < 0.12 ? 4 : a < 0.24 ? 3 : a < 0.62 ? 0 : a < 0.86 ? 1 : 2; return { ty, liv: ty === 0 ? (b < 0.42 ? 1 : b < 0.52 ? 2 : 0) : 0, len: [4.7, 4.7, 4.5, 5.3, 7.2, 11.8][ty] }; }
function initCars(per) {
  cars = []; let q = 0;
  for (const L of D.lanes) { const n = Math.floor((L.len / 60) * per * (0.6 + h(q + 1) * 0.7)), l = { ...L, c: [] }; for (let i = 0; i < n; i++) { const v = 10 + h(++q) * 6; l.c.push({ s: ((i + h(q + 0.5) * 0.5) / n) * L.len, v, top: v, id: q, ...kindOf(q, L.at) }); } l.c.sort((a, b) => a.s - b.s); cars.push(l); }
}
const out_ = new Map(); // cars that Kite has picked up or knocked out of their lane
function take(id) { for (const l of cars) { const i = l.c.findIndex(a => a.id % 9973 === id); if (i >= 0) { out_.set(id, [l, l.c[i]]); l.c.splice(i, 1); return; } } }
function give(id) { const q = out_.get(id); if (!q) return; const [l, a] = q; out_.delete(id); a.s = (a.s + l.len / 2) % l.len; a.v = 0; l.c.push(a); l.c.sort((a, b) => a.s - b.s); }
function stepCars(dt, t, ob) {
  const ph = t % 26, goX = ph < 11, goZ = ph > 13 && ph < 24; let n = 0; for (const l of cars) n += l.c.length; const out = new Float32Array(n * 7); let k = 0;
  for (const l of cars) {
    const c = l.c, green = l.axis ? goZ : goX, wait = []; if (ob) for (let i = 0; i < ob.length; i += 2) { const side = l.axis ? ob[i] : ob[i + 1], along = (l.axis ? ob[i + 1] : ob[i]) - l.from; if (Math.abs(side - l.at) < 1.9) wait.push(l.dir > 0 ? along : l.len - along); }
    for (let i = 0; i < c.length; i++) {
      const a = c[i], b = c[(i + 1) % c.length]; let gap = c.length > 1 ? (b.s - a.s + l.len) % l.len - (a.len + b.len) / 2 : 1e3;
      if (!green) { const st = l.stops; for (const q of st) { const g = q - a.s - a.len / 2; if (g > -0.5 && g < 60) { gap = Math.min(gap, Math.max(0.1, g + 1.5)); break; } } }
      for (const s of wait) { const g = s - a.s - a.len / 2 - 0.6; if (g > -1 && g < 45) gap = Math.min(gap, Math.max(0.1, g)); } // someone, or something, is in the road
      const want = 2.2 + a.v * 1.1, acc = 2.6 * (1 - (a.v / a.top) ** 4 - (want / Math.max(gap, 0.3)) ** 2); a.v = Math.max(0, a.v + Math.max(-11, acc) * dt);
    }
    for (const a of c) { a.s = (a.s + a.v * dt) % l.len; const u = l.dir > 0 ? a.s : l.len - a.s, e = Math.min(1, Math.min(a.s, l.len - a.s) / 12); out[k++] = l.axis ? l.at : l.from + u; out[k++] = l.axis ? l.from + u : l.at; out[k++] = l.axis ? 0 : l.dir; out[k++] = l.axis ? l.dir : 0; out[k++] = a.ty + a.liv * 10 + Math.min(0.999, Math.max(0.01, e)); out[k++] = a.id % 9973; out[k++] = a.v; }
    c.sort((a, b) => a.s - b.s);
  }
  return out;
}
function initBirds(n) { birds = { n, p: new Float32Array(n * 3), v: new Float32Array(n * 3) }; for (let i = 0; i < n; i++) { const f = i % D.flocks; birds.p.set([Math.cos(f * 2.1) * 260 + h(i) * 60, 90 + h(i + 0.5) * 50, Math.sin(f * 2.1) * 260 + h(i + 0.8) * 60], i * 3); birds.v.set([h(i + 0.1) - 0.5, 0, h(i + 0.2) - 0.5].map(a => a * 20), i * 3); } }
function stepBirds(dt, t, px, py, pz) {
  const { n, p, v } = birds, C = 7, g = new Map();
  for (let i = 0; i < n; i++) { const k = ((p[i * 3] / C) | 0) * 73856093 ^ ((p[i * 3 + 1] / C) | 0) * 19349663 ^ ((p[i * 3 + 2] / C) | 0) * 83492791; let l = g.get(k); if (!l) g.set(k, l = []); l.push(i); }
  for (const l of g.values()) for (const i of l) {
    let ax = 0, ay = 0, az = 0, mx = 0, my = 0, mz = 0, sx = 0, sy = 0, sz = 0, c = 0; const I = i * 3;
    for (let q = 0; q < Math.min(l.length, 28); q++) { const j = l[q]; if (j === i) continue; const J = j * 3, dx = p[J] - p[I], dy = p[J + 1] - p[I + 1], dz = p[J + 2] - p[I + 2], d = dx * dx + dy * dy + dz * dz; mx += dx; my += dy; mz += dz; ax += v[J]; ay += v[J + 1]; az += v[J + 2]; c++; if (d < 5) { sx -= dx / (d + 0.1); sy -= dy / (d + 0.1); sz -= dz / (d + 0.1); } }
    if (c) { v[I] += ((mx / c) * 0.7 + (ax / c - v[I]) * 1.4 + sx * 7) * dt; v[I + 1] += ((my / c) * 0.7 + (ay / c - v[I + 1]) * 1.4 + sy * 7) * dt; v[I + 2] += ((mz / c) * 0.7 + (az / c - v[I + 2]) * 1.4 + sz * 7) * dt; }
    const f = i % D.flocks, T = t * 0.06 + f * 2.1, hx = Math.cos(T) * (300 + 90 * Math.sin(t * 0.03 + f)), hz = Math.sin(T * 1.3) * 330, hy = 120 + 40 * Math.sin(t * 0.09 + f * 2);
    v[I] += (hx - p[I]) * 0.09 * dt; v[I + 1] += (hy - p[I + 1]) * 0.35 * dt; v[I + 2] += (hz - p[I + 2]) * 0.09 * dt;
    const qx = p[I] - px, qy = p[I + 1] - py, qz = p[I + 2] - pz, qd = qx * qx + qy * qy + qz * qz; if (qd < 700) { const m = (700 - qd) * 0.4 * dt / Math.sqrt(qd + 1); v[I] += qx * m; v[I + 1] += qy * m; v[I + 2] += qz * m; }
    const s = Math.hypot(v[I], v[I + 1], v[I + 2]) || 1, w = Math.max(11, Math.min(24, s)) / s; v[I] *= w; v[I + 1] *= w; v[I + 2] *= w; p[I] += v[I] * dt; p[I + 1] += v[I + 1] * dt; p[I + 2] += v[I + 2] * dt;
  }
  const out = new Float32Array(n * 6); for (let i = 0; i < n; i++) { out.set(p.subarray(i * 3, i * 3 + 3), i * 6); out.set(v.subarray(i * 3, i * 3 + 3), i * 6 + 3); } return out;
}
onmessage = e => {
  const m = e.data; if (m.take != null) return take(m.take); if (m.give != null) return give(m.give);
  if (m.init) { kind = m.init; D = m.data; seed = 1.37; if (kind === 'peds') initPeds(m.n, m.id); else if (kind === 'cars') initCars(m.n); else initBirds(m.n); return; }
  const t0 = performance.now(), dt = Math.min(0.1, m.dt);
  const out = kind === 'peds' ? stepPeds(dt, m.x, m.y, m.z, m.r) : kind === 'cars' ? stepCars(dt, m.t, m.ob) : stepBirds(dt, m.t, m.x, m.y, m.z);
  postMessage({ out, ms: performance.now() - t0 }, [out.buffer]);
};
