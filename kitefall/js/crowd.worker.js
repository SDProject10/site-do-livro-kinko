// City life on spare CPU cores: pedestrians and traffic.
let kind, D, seed;
const h = n => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5453; return x - Math.floor(x); };
let peds, cars, grid;
function initPeds(n, id) {
  const B = D.blocks; peds = { n, b: new Uint16Array(n), s: new Float32Array(n), v: new Float32Array(n), o: new Float32Array(n), ph: new Float32Array(n), x: new Float32Array(n), z: new Float32Array(n), dx: new Float32Array(n), dz: new Float32Array(n), id: new Uint32Array(n) };
  for (let i = 0; i < n; i++) { const q = i + id * 100003; peds.id[i] = q; peds.b[i] = Math.floor(h(q) * B.length); peds.s[i] = h(q + 0.3) * 400; peds.v[i] = (h(q + 0.6) < 0.5 ? -1 : 1) * (1 + h(q + 0.9) * 0.9); peds.o[i] = 1.3 + h(q + 0.1) * 2.6; peds.ph[i] = h(q + 0.7) * 6; }
}
// The same few people always live around Kite: whoever is left far behind turns up again on a pavement near by, too far off to be seen arriving.
function rejoinPeds(px, pz) {
  const P = peds, B = D.blocks, near = []; B.forEach((b, i) => { if (Math.max(b[0] - px, px - b[1], b[2] - pz, pz - b[3]) < 85) near.push(i); }); if (!near.length) return; let n = 0;
  for (let i = 0; i < P.n && n < 12; i++) { if (Math.max(Math.abs(P.x[i] - px), Math.abs(P.z[i] - pz)) < 105) continue;
    for (let t = 0; t < 6; t++) { const k = near[Math.random() * near.length | 0], b = B[k], w = b[1] - b[0], d = b[3] - b[2], a = Math.random() * 2 * (w + d); let s = a, x, z; if (s < w) { x = b[0] + s; z = b[2]; } else if ((s -= w) < d) { x = b[1]; z = b[2] + s; } else if ((s -= d) < w) { x = b[1] - s; z = b[3]; } else { x = b[0]; z = b[3] - s + w; }
      const q = Math.hypot(x - px, z - pz); if (q < (settle > 0 ? 6 : 58) || q > 95) continue; P.b[i] = k; P.s[i] = a; n++; break; } }
}
let settle = 60; // after Kite is moved, the street around him may fill right up to his feet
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
  if (jump(px, pz)) settle = 60; if (settle > 0) settle--; rejoinPeds(px, pz); // positions are known by now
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
function initCars(total) { // exactly this many, shared out by lane length
  cars = []; let q = 0, sum = 0, done = 0; const W = D.lanes.map((L, i) => L.len * (0.6 + h(i + 1) * 0.7)), all = W.reduce((a, b) => a + b, 0);
  for (const [i, L] of D.lanes.entries()) { sum += W[i]; const n = Math.round((sum / all) * total) - done; done += n; const l = { ...L, c: [] }; for (let i = 0; i < n; i++) { const v = 10 + h(++q) * 6; l.c.push({ s: ((i + h(q + 0.5) * 0.5) / n) * L.len, v, top: v, id: q, ...kindOf(q, L.at) }); } l.c.sort((a, b) => a.s - b.s); cars.push(l); }
}
let lx = 0, lz = 0; const jump = (x, z) => { const far = Math.hypot(x - lx, z - lz) > 90; lx = x; lz = z; return far; }; // Kite was moved, not swung: fill the street at once
function rejoinCars(px, pz) {
  let n = 0; for (const l of cars) for (let i = l.c.length - 1; i >= 0 && n < 3; i--) {
    const a = l.c[i], u = l.from + (l.dir > 0 ? a.s : l.len - a.s), x = l.axis ? l.at : u, z = l.axis ? u : l.at; if (Math.hypot(x - px, z - pz) < 430) continue;
    for (let t = 0; t < 8; t++) { const m = cars[Math.random() * cars.length | 0], c = m.axis ? px : pz, o = m.axis ? pz : px, side = Math.abs(m.at - c); if (side > 330) continue; const at = o + (Math.random() < 0.5 ? -1 : 1) * (fresh > 0 ? Math.random() * 330 : 210 + Math.random() * 170) - m.from; if (at < 25 || at > m.len - 25) continue;
      const S = m.dir > 0 ? at : m.len - at; if (m.c.some(q => Math.abs(q.s - S) < (q.len + a.len) / 2 + 9)) continue; l.c.splice(i, 1); a.s = S; a.v = a.top * 0.7; a.in = fresh > 0 ? 1 : 0; m.c.push(a); m.c.sort((p, q) => p.s - q.s); n++; break; }
  }
}
let fresh = 60;
const out_ = new Map(); // cars that Kite has picked up or knocked out of their lane
function take(id) { for (const l of cars) { const i = l.c.findIndex(a => a.id % 9973 === id); if (i >= 0) { out_.set(id, [l, l.c[i]]); l.c.splice(i, 1); return; } } }
function give(id) { const q = out_.get(id); if (!q) return; const [l, a] = q; out_.delete(id); a.s = (a.s + l.len / 2) % l.len; a.v = 0; l.c.push(a); l.c.sort((a, b) => a.s - b.s); }
function stepCars(dt, t, ob, px, pz) {
  if (jump(px, pz)) fresh = 40; fresh--; for (let i = fresh > 0 ? 4 : 1; i--;) rejoinCars(px, pz);
  const ph = t % 26, goX = ph < 11, goZ = ph > 13 && ph < 24; let n = 0; for (const l of cars) n += l.c.length; const out = new Float32Array(n * 7); let k = 0;
  for (const l of cars) {
    const c = l.c, green = l.axis ? goZ : goX, wait = []; if (ob) for (let i = 0; i < ob.length; i += 2) { const side = l.axis ? ob[i] : ob[i + 1], along = (l.axis ? ob[i + 1] : ob[i]) - l.from; if (Math.abs(side - l.at) < 1.9) wait.push(l.dir > 0 ? along : l.len - along); }
    for (let i = 0; i < c.length; i++) {
      const a = c[i], b = c[(i + 1) % c.length]; let gap = c.length > 1 ? (b.s - a.s + l.len) % l.len - (a.len + b.len) / 2 : 1e3;
      if (!green) { const st = l.stops; for (const q of st) { const g = q - a.s - a.len / 2; if (g > -0.5 && g < 60) { gap = Math.min(gap, Math.max(0.1, g + 1.5)); break; } } }
      for (const s of wait) { const g = s - a.s - a.len / 2 - 0.6; if (g > -1 && g < 45) gap = Math.min(gap, Math.max(0.1, g)); } // someone, or something, is in the road
      const want = 2.2 + a.v * 1.1, acc = 2.6 * (1 - (a.v / a.top) ** 4 - (want / Math.max(gap, 0.3)) ** 2); a.v = Math.max(0, a.v + Math.max(-11, acc) * dt);
    }
    for (const a of c) { a.s = (a.s + a.v * dt) % l.len; const u = l.dir > 0 ? a.s : l.len - a.s, e = Math.min(1, Math.min(a.s, l.len - a.s) / 12, a.in = Math.min(1, (a.in ?? 1) + dt * 0.8)); out[k++] = l.axis ? l.at : l.from + u; out[k++] = l.axis ? l.from + u : l.at; out[k++] = l.axis ? 0 : l.dir; out[k++] = l.axis ? l.dir : 0; out[k++] = a.ty + a.liv * 10 + Math.min(0.999, Math.max(0.01, e)); out[k++] = a.id % 9973; out[k++] = a.v; }
    c.sort((a, b) => a.s - b.s);
  }
  return out;
}
onmessage = e => {
  const m = e.data; if (m.take != null) return take(m.take); if (m.give != null) return give(m.give);
  if (m.init) { kind = m.init; D = m.data; seed = 1.37; if (kind === 'peds') initPeds(m.n, m.id); else initCars(m.n); return; }
  const t0 = performance.now(), dt = Math.min(0.1, m.dt);
  const out = kind === 'peds' ? stepPeds(dt, m.x, m.y, m.z, m.r) : stepCars(dt, m.t, m.ob, m.x, m.z);
  postMessage({ out, ms: performance.now() - t0 }, [out.buffer]);
};
