// Decides, on its own core, which modelled pieces every nearby wall needs and at what detail.
let B, KINDS, GRID, props, cache = new Map(); const CELL = 40, key = (a, c) => (a + 500) * 1000 + c + 500;
const h = (a, b, c) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
// windows as the wall shader draws them: storey height and bay width per style come with each building
function wall(i, f) {
  const id = i * 4 + f; let L = cache.get(id); if (L) return L; L = []; cache.set(id, L);
  const b = B[i], alongX = f < 2, W = alongX ? b.x1 - b.x0 : b.z1 - b.z0, n = Math.max(1, Math.floor(W / b.ww)), cw = W / n, sx = cw / b.ww;
  const ry = [0, Math.PI, Math.PI / 2, -Math.PI / 2][f], fx = [0, 0, 1, -1][f], fz = [1, -1, 0, 0][f], px = f === 2 ? b.x1 : b.x0, pz = f === 0 ? b.z1 : b.z0;
  const at = u => (alongX ? [b.x0 + u, pz] : [px, b.z0 + u]);
  const open = (x, y, z) => { x += fx * 0.5; z += fz * 0.5; for (const j of GRID.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || []) { const o = B[j]; if (j !== i && x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && y >= o.y0 && y < o.y1) return false; } return true; };
  const add = (k, u, y, s, seed) => { const [x, z] = at(u); if (open(x, y + 0.6, z)) L.push([KINDS.indexOf(k), x, y, z, ry, s, seed]); };
  const shops = b.y0 === 0 && b.style < 4, k0 = Math.max(shops ? 1 : 0, Math.round(b.y0 / b.fh)), k1 = Math.floor((b.y1 - 0.6) / b.fh + 0.01);
  if (shops) { const m = Math.max(1, Math.floor(W / 7)), sw = W / m; for (let c = 0; c < m; c++) { const q = h(c, b.seed, f); add(q < 0.55 ? 'awning' : 'signed', (c + 0.5) * sw, 0.18, sw / 7, q); } }
  const kind = b.style === 0 ? (h(b.seed, 1, 0) < 0.45 ? 'arch' : 'sash') : ['', 'deco', 'curtain', 'frame'][b.style];
  if (kind) for (let k = k0; k < k1; k++) for (let c = 0; c < n; c++) { const q = h(c + f * 31, k, b.seed); add(b.style === 0 ? (q < 0.13 ? 'sashac' : q > 0.94 ? 'sashpl' : kind) : kind, (c + 0.5) * cw, k * b.fh, sx, q); }
  if (b.roof && b.style === 0) { const m = Math.max(1, Math.round(W / 1.2)); for (let c = 0; c < m; c++) add('cornice', ((c + 0.5) * W) / m, b.y1, W / m / 1.2, 0); }
  if (b.roof === 2 && b.style === 1) { const m = Math.max(1, Math.round(W / 2.5)); for (let c = 0; c < m; c++) add('crown', ((c + 0.5) * W) / m, b.y1, W / m / 2.5, 0); }
  return L;
}
onmessage = e => {
  const m = e.data;
  if (m.boxes) { B = m.boxes; KINDS = m.kinds; props = new Map(); GRID = new Map(); B.forEach((b, i) => { for (let a = Math.floor(b.x0 / CELL); a <= Math.floor(b.x1 / CELL); a++) for (let c = Math.floor(b.z0 / CELL); c <= Math.floor(b.z1 / CELL); c++) { const k = key(a, c); if (!GRID.has(k)) GRID.set(k, []); GRID.get(k).push(i); } }); for (const p of m.props) { const k = key(Math.floor(p[1] / CELL), Math.floor(p[3] / CELL)); if (!props.has(k)) props.set(k, []); props.get(k).push(p); } return; }
  const t0 = performance.now(), { x, y, z, rn, rf } = m, reach = m.reach, near = KINDS.map(() => []), far = KINDS.map(() => []), R = rf * 1.7, seen = new Set(); if (cache.size > 9000) cache.clear();
  const place = (p, col, solo) => { const dx = p[1] - x, dy = p[2] - y, dz = p[3] - z, d2 = dx * dx + dy * dy + dz * dz, r = reach[p[0]], far1 = rf * r, n1 = rn * (solo ? 1.6 : r > 1 ? 1.2 : 1); if (d2 < n1 * n1) near[p[0]].push(p, col, n1 * 9); else if (!solo && d2 < far1 * far1) far[p[0]].push(p, col, far1); };
  for (let a = Math.floor((x - R) / CELL); a <= Math.floor((x + R) / CELL); a++) for (let c = Math.floor((z - R) / CELL); c <= Math.floor((z + R) / CELL); c++) {
    for (const i of GRID.get(key(a, c)) || []) {
      if (seen.has(i)) continue; seen.add(i); const b = B[i], g = 9; const ex = Math.max(b.x0 - x, 0, x - b.x1), ez = Math.max(b.z0 - z, 0, z - b.z1); if (ex * ex + ez * ez > R * R) continue;
      if (z > b.z1 - g) for (const p of wall(i, 0)) place(p, b.rgb); if (z < b.z0 + g) for (const p of wall(i, 1)) place(p, b.rgb); if (x > b.x1 - g) for (const p of wall(i, 2)) place(p, b.rgb); if (x < b.x0 + g) for (const p of wall(i, 3)) place(p, b.rgb);
    }
    for (const p of props.get(key(a, c)) || []) place(p, p[8] || [1, 1, 1], p[7]);
  }
  const out = [], tr = [];
  [near, far].forEach((S, l) => S.forEach((L, k) => {
    // plentiful pieces are cut into tiles around the camera, so the tiles behind it can be skipped
    const N = L.length / 3; if (!N) return; const T = N > 260 ? 4 : 1, W = (l ? rf * reach[k] : rn * 1.7) * 2 / T, tiles = new Map();
    for (let i = 0; i < N; i++) { const p = L[i * 3], c = T === 1 ? 0 : clamp((p[1] - x) / W + 2) * 4 + clamp((p[3] - z) / W + 2); let t = tiles.get(c); if (!t) tiles.set(c, t = []); t.push(i); }
    for (const [tile, ids] of tiles) {
      const n = ids.length, M = new Float32Array(n * 16), C = new Float32Array(n * 4), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
      ids.forEach((id, i) => { const p = L[id * 3], [, px, py, pz, ry, s, seed] = p, col = L[id * 3 + 1], u = props_u(p), c = Math.cos(ry), q = Math.sin(ry), o = i * 16; M[o] = c * s; M[o + 2] = -q * s; M[o + 5] = u; M[o + 8] = q * u; M[o + 10] = c * u; M[o + 12] = px; M[o + 13] = py; M[o + 14] = pz; M[o + 15] = 1; C[i * 4] = col[0]; C[i * 4 + 1] = col[1]; C[i * 4 + 2] = col[2]; C[i * 4 + 3] = Math.floor(L[id * 3 + 2]) + Math.min(0.99, Math.max(0.005, seed)); for (let e = 0; e < 3; e++) { lo[e] = Math.min(lo[e], p[e + 1]); hi[e] = Math.max(hi[e], p[e + 1]); } });
      out.push({ id: (l * KINDS.length + k) * 16 + tile, n, M, C, s: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 + 14] }); tr.push(M.buffer, C.buffer);
    }
  }));
  postMessage({ out, ms: performance.now() - t0 }, tr);
};
const props_u = p => (p[7] ? p[5] : 1); // loose props scale evenly, wall pieces only stretch sideways
const clamp = v => Math.max(0, Math.min(3, Math.floor(v)));
