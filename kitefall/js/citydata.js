// City layout and collision. Pure data: no rendering, so it can be tested in Node.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roads sit on the grid lines; blocks fill the space between them.
export const G = { cols: 12, rows: 14, px: 110, pz: 82, ax: 13, sz: 10, walk: 4.5, curb: 0.18 };
export const EXT = { x: (G.cols * G.px) / 2, z: (G.rows * G.pz) / 2 };
export const roadX = i => (i - G.cols / 2) * G.px;
export const roadZ = j => (j - G.rows / 2) * G.pz;
export const blockRect = (i, j) => ({
  x0: roadX(i) + G.ax, x1: roadX(i + 1) - G.ax, z0: roadZ(j) + G.sz, z1: roadZ(j + 1) - G.sz,
});

export const isPark = (i, j) => i >= 7 && i <= 8 && j >= 8 && j <= 10;
export const isSpire = (i, j) => i === 5 && j === 4;
export const isYard = (i, j) => i === 2 && j === 9;

const CELL = 40;

export function buildCity(seed = 77) {
  const R = rng(seed);
  const boxes = [];   // solid boxes: x0,y0,z0,x1,y1,z1 + look
  const roofs = [];   // where rooftop props may stand
  const blocks = [];
  const add = b => (boxes.push(b), b);

  const bump = (x, z, cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
  const heightAt = (x, z) =>
    26 + 165 * bump(x, z, -30, -200, 170) + 105 * bump(x, z, 190, 120, 130) + 62 * bump(x, z, -330, 60, 120)
    + 40 * bump(x, z, 380, -330, 120);

  const PALS = {
    brick: [0x8a4a38, 0x9c5a42, 0x74402f, 0xa8735a, 0x6b4a40, 0xb08968],
    stone: [0xc9b79a, 0xb9a88e, 0xd6c7ab, 0xa89a86, 0xbfa98a],
    glass: [0x4f7384, 0x3f5f78, 0x6b8a8f, 0x5a6f86, 0x86785f],
    grid: [0xb8b4aa, 0x9a9c9c, 0xcdc6b8, 0x7f858a],
  };
  const pick = a => a[(R() * a.length) | 0];

  function building(x0, z0, x1, z1, h) {
    const w = x1 - x0, d = z1 - z0;
    const roll = R();
    const seedv = R() * 1000;
    const base = { seed: seedv };
    let style = h < 48 ? (roll < 0.78 ? 0 : 3) : h > 105 ? (roll < 0.42 ? 2 : roll < 0.78 ? 1 : 3) : roll < 0.3 ? 2 : roll < 0.55 ? 1 : roll < 0.75 ? 3 : 0;
    const col = pick([PALS.brick, PALS.stone, PALS.glass, PALS.grid][style]);
    const fh = [3.4, 3.9, 4, 3.7][style], ww = [2.7, 2.5, 1.7, 3.3][style];
    h = Math.max(4, Math.round(h / fh)) * fh + 0.6;
    const mk = (a, b, c, e, y0, y1) => add({ x0: a, y0, z0: b, x1: c, y1, z1: e, style, col, fh, ww, ...base });
    let top;
    if (style === 1) {
      // stepped tower
      const n = h > 90 ? 4 : h > 55 ? 3 : 2;
      let y = 0, ins = 0;
      for (let k = 0; k < n; k++) {
        const y1 = k === n - 1 ? h : Math.round((h * [0.42, 0.68, 0.86, 1][k]) / fh) * fh;
        const maxIns = Math.min(w, d) * 0.36;
        ins = Math.min(maxIns, k * (2 + R() * 1.6));
        top = mk(x0 + ins, z0 + ins, x1 - ins, z1 - ins, y, y1);
        roofs.push({ b: top, last: k === n - 1, ins: k < n - 1 ? 2 : 0 });
        y = y1;
      }
    } else if (style === 2 && h > 70 && R() < 0.6) {
      const py = Math.round((12 + R() * 12) / fh) * fh;
      const p = mk(x0, z0, x1, z1, 0, py);
      roofs.push({ b: p, last: false, ins: 4 });
      const i = 2.5 + R() * 3;
      top = mk(x0 + i, z0 + i, x1 - i, z1 - i, py, h);
      roofs.push({ b: top, last: true, ins: 0 });
    } else {
      top = mk(x0, z0, x1, z1, 0, h);
      roofs.push({ b: top, last: true, ins: 0 });
    }
  }

  function lots(x0, z0, x1, z1, h, depth) {
    const w = x1 - x0, d = z1 - z0;
    const want = h > 100 ? 34 : h > 55 ? 27 : 21;
    if (depth < 4 && (w > want * 1.45 || d > want * 1.45)) {
      const t = 0.42 + R() * 0.16;
      const gap = R() < 0.3 ? 3.2 : 0; // the odd alley
      if (w / d > 0.9) {
        const m = x0 + w * t;
        lots(x0, z0, m - gap / 2, z1, h, depth + 1); lots(m + gap / 2, z0, x1, z1, h, depth + 1);
      } else {
        const m = z0 + d * t;
        lots(x0, z0, x1, m - gap / 2, h, depth + 1); lots(x0, m + gap / 2, x1, z1, h, depth + 1);
      }
      return;
    }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    building(x0, z0, x1, z1, Math.min(250, heightAt(cx, cz) * (0.62 + R() * 0.72)));
  }

  let spire = null;
  for (let i = 0; i < G.cols; i++) for (let j = 0; j < G.rows; j++) {
    const b = blockRect(i, j);
    const type = isPark(i, j) ? 1 : isSpire(i, j) ? 2 : isYard(i, j) ? 3 : 0;
    blocks.push({ ...b, i, j, type });
    const L = { x0: b.x0 + G.walk, x1: b.x1 - G.walk, z0: b.z0 + G.walk, z1: b.z1 - G.walk };
    if (type === 0) lots(L.x0, L.z0, L.x1, L.z1, heightAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2), 0);
    if (type === 2) {
      // The Halyard Spire: the landmark of Port Solace
      const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
      const T = [[22, 0, 60], [18.5, 60, 150], [15, 150, 230], [11, 230, 296], [7, 296, 338], [3, 338, 372]];
      for (const [r, y0, y1] of T) {
        const t = add({ x0: cx - r, y0, z0: cz - r, x1: cx + r, y1, z1: cz + r, style: 4, col: 0xd9c9a4, fh: 4, ww: 2, seed: 5 });
        roofs.push({ b: t, last: false, ins: 0, bare: true });
      }
      spire = { x: cx, z: cz, y: 372 };
    }
  }

  // Collision grid
  const gx = Math.ceil((EXT.x * 2 + 160) / CELL), gz = Math.ceil((EXT.z * 2 + 160) / CELL);
  const cells = Array.from({ length: gx * gz }, () => []);
  const cx = x => Math.max(0, Math.min(gx - 1, Math.floor((x + EXT.x + 80) / CELL)));
  const cz = z => Math.max(0, Math.min(gz - 1, Math.floor((z + EXT.z + 80) / CELL)));
  const city = { boxes, roofs, blocks, spire, heightAt, perches: [] };
  let stamp = 1;
  city.insert = b => {
    b.m = 0;
    for (let a = cx(b.x0); a <= cx(b.x1); a++) for (let c = cz(b.z0); c <= cz(b.z1); c++) cells[a + c * gx].push(b);
  };
  boxes.forEach(city.insert);

  city.near = (x, z, r, out = []) => {
    out.length = 0; stamp++;
    for (let a = cx(x - r); a <= cx(x + r); a++) for (let c = cz(z - r); c <= cz(z + r); c++)
      for (const b of cells[a + c * gx]) if (b.m !== stamp) {
        b.m = stamp;
        if (!b.off && b.x1 > x - r && b.x0 < x + r && b.z1 > z - r && b.z0 < z + r) out.push(b);
      }
    return out;
  };

  // Ray against the solid boxes. Direction must be normalised.
  const hit = { t: 0, nx: 0, ny: 0, nz: 0, box: null };
  city.ray = (ox, oy, oz, dx, dy, dz, max) => {
    stamp++;
    let best = max, found = null, bn = 0, bs = 0;
    const steps = Math.ceil((max * Math.hypot(dx, dz)) / (CELL * 0.45)) + 1;
    let lastA = -1, lastC = -1;
    const visit = (a, c) => {
      if (a < 0 || c < 0 || a >= gx || c >= gz) return;
      for (const b of cells[a + c * gx]) {
        if (b.m === stamp || b.off) continue;
        b.m = stamp;
        let t0 = 0, t1 = best, n = -1, s = 0, ok = true;
        for (let k = 0; k < 3; k++) {
          const o = k === 0 ? ox : k === 1 ? oy : oz, d = k === 0 ? dx : k === 1 ? dy : dz;
          const lo = k === 0 ? b.x0 : k === 1 ? b.y0 : b.z0, hi = k === 0 ? b.x1 : k === 1 ? b.y1 : b.z1;
          if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) { ok = false; break; } continue; }
          let a0 = (lo - o) / d, a1 = (hi - o) / d, sg = -1;
          if (a0 > a1) { const q = a0; a0 = a1; a1 = q; sg = 1; }
          if (a0 > t0) { t0 = a0; n = k; s = sg; }
          if (a1 < t1) t1 = a1;
          if (t0 > t1) { ok = false; break; }
        }
        if (ok && n >= 0 && t0 < best) { best = t0; found = b; bn = n; bs = s; }
      }
    };
    for (let q = 0; q <= steps; q++) {
      const t = (max * q) / steps, a = cx(ox + dx * t), c = cz(oz + dz * t);
      if (a === lastA && c === lastC) continue;
      if (lastA >= 0 && a !== lastA && c !== lastC) { visit(lastA, c); visit(a, lastC); }
      visit(a, c); lastA = a; lastC = c;
    }
    if (!found) return null;
    hit.t = best; hit.box = found; hit.nx = bn === 0 ? bs : 0; hit.ny = bn === 1 ? bs : 0; hit.nz = bn === 2 ? bs : 0;
    return hit;
  };
  city.clear = (a, b, slack = 0.6) => {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, L = Math.hypot(dx, dy, dz) || 1;
    const h = city.ray(a.x, a.y, a.z, dx / L, dy / L, dz / L, L);
    return !h || h.t > L - slack;
  };
  city.inBlock = (x, z) => {
    const i = Math.floor(x / G.px + G.cols / 2), j = Math.floor(z / G.pz + G.rows / 2);
    if (i < 0 || j < 0 || i >= G.cols || j >= G.rows) return null;
    const b = blocks[i * G.rows + j];
    return x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 ? b : null;
  };
  city.floor = (x, z) => (city.inBlock(x, z) ? G.curb : 0);
  // Highest solid top under a point
  city.topAt = (x, z, below = 1e9) => {
    let y = city.floor(x, z);
    for (const b of city.near(x, z, 0.3)) if (b.y1 <= below && b.y1 > y) y = b.y1;
    return y;
  };

  // Perch points along every roof rim, for point launches
  const pc = new Map();
  const key = (a, c) => a * 1000 + c;
  for (const { b } of roofs) {
    const pts = [];
    const w = b.x1 - b.x0, d = b.z1 - b.z0, y = b.y1;
    const nx = Math.max(1, Math.round(w / 9)), nz = Math.max(1, Math.round(d / 9));
    for (let k = 0; k <= nx; k++) for (const z of [b.z0, b.z1]) pts.push([b.x0 + (w * k) / nx, z]);
    for (let k = 1; k < nz; k++) for (const x of [b.x0, b.x1]) pts.push([x, b.z0 + (d * k) / nz]);
    for (const [x, z] of pts) {
      const mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2;
      const p = { x: x + Math.sign(mx - x) * 0.35, y, z: z + Math.sign(mz - z) * 0.35 };
      let buried = false;
      for (const o of city.near(p.x, p.z, 0.2)) if (o !== b && o.y1 > y + 0.3 && o.y0 < y + 2) buried = true;
      if (buried) continue;
      city.perches.push(p);
      const kk = key(Math.floor(p.x / CELL), Math.floor(p.z / CELL));
      if (!pc.has(kk)) pc.set(kk, []);
      pc.get(kk).push(p);
    }
  }
  city.perchesNear = (x, z, r, out = []) => {
    out.length = 0;
    for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++)
      for (let c = Math.floor((z - r) / CELL); c <= Math.floor((z + r) / CELL); c++) {
        const l = pc.get(key(a, c)); if (l) for (const p of l) out.push(p);
      }
    return out;
  };
  return city;
}
