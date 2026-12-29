// A line-by-line copy of padel/src/shared for the browser preview. The Luau files are the originals:
// change those first, then this, and run tests/web_check to prove they still agree. Metres, seconds.
export const V = (x = 0, y = 0, z = 0) => ({ x, y, z });
const add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z), sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z), mul = (a, k) => V(a.x * k, a.y * k, a.z * k);
const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, cross = (a, b) => V(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x), len = a => Math.hypot(a.x, a.y, a.z);
export const vec = { add, sub, mul, dot, cross, len };
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, m) => ((a % m) + m) % m, rad = d => d * Math.PI / 180, abs = Math.abs;

export const Config = {
  Court: { halfWidth: 5, halfLength: 10, netCentre: .88, netEnd: .92, serviceLine: 6.95, lineWidth: .05, centreLineExtra: .2, glassHeight: 3, backHeight: 4,
    sideSteps: [{ length: 2, glass: 3, top: 4 }, { length: 2, glass: 2, top: 3 }], sideMeshHeight: 3, wallThickness: .012, gateFrom: .1, gateWidth: 1.05, gateHeight: 2 },
  Ball: { radius: .033, mass: .0577, inertia: .55, drag: .55, air: 1.2, gravity: 9.81, spinDecay: .12, visualScale: 1.5 },
  Surfaces: { turf: { bounce: .77, slow: .007, least: .5, grip: .55 }, floor: { bounce: .74, slow: .007, least: .5, grip: .6 }, glass: { bounce: .78, slow: .007, least: .52, grip: .22 }, mesh: { bounce: .52, slow: .006, least: .3, grip: .6 } },
  Mesh: { cell: .05, tilt: .3, spread: .16 },
  Sim: { step: 1 / 240, assistedPace: .82, advancedPace: 1 },
  Player: { speed: 5, reach: 1.35, reachHigh: 2.5, idealSide: .75, waist: 1, swingLead: .16, swingWindow: .2, planAhead: .42, chargeTime: .6 },
};
const C = Config.Court, B = Config.Ball, P = Config.Player, R = B.radius, G = B.gravity;

// ---- Court
export const Court = {
  netHeight: x => C.netCentre + (C.netEnd - C.netCentre) * Math.min(1, abs(x) / C.halfWidth),
  inside: (x, z) => abs(x) <= C.halfWidth && abs(z) <= C.halfLength,
  panels: [], lines: [],
};
{
  const W = C.halfWidth, L = C.halfLength, T = C.wallThickness, { min, max } = Math, put = (name, surface, a, b) => Court.panels.push({ name, surface, min: a, max: b });
  const back = (n, s, e, y0, y1) => put(n, s, V(-W - T, y0, min(e * L, e * (L + T))), V(W + T, y1, max(e * L, e * (L + T))));
  const side = (n, u, s, e, from, to, y0, y1) => put(n, u, V(min(s * W, s * (W + T)), y0, min(e * from, e * to)), V(max(s * W, s * (W + T)), y1, max(e * from, e * to)));
  const g0 = C.gateFrom, g1 = g0 + C.gateWidth;
  for (const e of [-1, 1]) {
    back('BackGlass', 'glass', e, 0, C.glassHeight); back('BackMesh', 'mesh', e, C.glassHeight, C.backHeight);
    for (const s of [-1, 1]) {
      let z = L;
      for (const st of C.sideSteps) { side('SideGlass', 'glass', s, e, z - st.length, z, 0, st.glass); side('SideMeshHigh', 'mesh', s, e, z - st.length, z, st.glass, st.top); z -= st.length; }
      side('SideMesh', 'mesh', s, e, g1, z, 0, C.sideMeshHeight); side('GateTop', 'mesh', s, e, g0, g1, C.gateHeight, C.sideMeshHeight); side('NetPost', 'mesh', s, e, 0, g0, 0, C.sideMeshHeight);
    }
    const h = C.lineWidth / 2, q = e * (C.serviceLine + C.centreLineExtra);
    Court.lines.push([-W, e * C.serviceLine - h, W, e * C.serviceLine + h], [-h, min(0, q), h, max(0, q)]);
  }
}

// ---- Ball
const AREA = .5 * B.air * Math.PI * R * R / B.mass, SKIN = 1e-4, NET_HALF = .006, UP = V(0, 1, 0), STEP = Config.Sim.step;
function accel(v, w) {
  const speed = len(v);
  if (speed < 1e-3) return V(0, -G, 0);
  let a = mul(v, -AREA * B.drag * speed); a.y -= G;
  const side = cross(w, v), m = len(side);
  if (m > 1e-3) { const s = R * (m / speed) / speed; a = add(a, mul(side, AREA * speed * speed * (s / (2 * s + 1)) / m)); }
  return a;
}
function advance(b, dt) {
  const mid = add(b.vel, mul(accel(b.vel, b.spin), dt * .5));
  b.vel = add(b.vel, mul(accel(mid, b.spin), dt)); b.spin = mul(b.spin, 1 - B.spinDecay * dt);
  return mul(mid, dt);
}
const AX = ['x', 'y', 'z'], axis = (i, s) => V(i === 0 ? s : 0, i === 1 ? s : 0, i === 2 ? s : 0);
function sweep(p, d, lo, hi) {
  let enter = -Infinity, exit = Infinity, face = 0, way = 0;
  for (let i = 0; i < 3; i++) {
    const k = AX[i];
    if (abs(d[k]) < 1e-9) { if (p[k] <= lo[k] || p[k] >= hi[k]) return null; }
    else {
      let t0 = (lo[k] - p[k]) / d[k], t1 = (hi[k] - p[k]) / d[k], s = -1;
      if (t0 > t1) { [t0, t1] = [t1, t0]; s = 1; }
      if (t0 > enter) { enter = t0; face = i; way = s; }
      exit = Math.min(exit, t1);
    }
  }
  if (enter > exit || enter > 1 || exit <= 0) return null;
  if (enter >= 0) return { t: enter, n: axis(face, way) };
  let best = Infinity, n = UP;
  for (let i = 0; i < 3; i++) { const k = AX[i], a = p[k] - lo[k], z = hi[k] - p[k]; if (a < best) { best = a; n = axis(i, -1); } if (z < best) { best = z; n = axis(i, 1); } }
  return dot(d, n) >= 0 ? null : { t: 0, n };
}
function hash(a, b, c) {
  const M = 4294967296;
  let h = (mod(a * 73856093, M) ^ mod(b * 19349663, M) ^ mod(c * 83492791, M)) >>> 0;
  h = (h ^ (h >>> 13)) >>> 0; h = mod(h * 1274126, M); h = (h ^ (h >>> 16)) >>> 0;
  return (h % 65536) / 32768 - 1;
}
function bounce(b, n, surface) {
  const spec = Config.Surfaces[surface], vn = dot(b.vel, n);
  if (vn >= 0) return;
  let rebound = Math.max(spec.least, spec.bounce - spec.slow * -vn), face = n;
  if (surface === 'mesh') {
    const M = Config.Mesh, x = Math.floor(b.pos.x / M.cell), y = Math.floor(b.pos.y / M.cell), z = Math.floor(b.pos.z / M.cell);
    const t1 = abs(n.y) > .5 ? V(1, 0, 0) : UP, t2 = cross(n, t1);
    face = add(add(n, mul(t1, hash(x, y, z) * M.tilt)), mul(t2, hash(y, z, x + 7) * M.tilt)); face = mul(face, 1 / len(face));
    rebound += hash(z, x + 3, y) * M.spread;
  } else if (surface === 'glass' && abs(b.pos.x) > C.halfWidth - R - .03 && abs(b.pos.z) > C.halfLength - R - .03) rebound *= .8;
  if (vn > -.25 && surface !== 'glass') rebound = 0;
  let into = dot(b.vel, face);
  if (into >= 0) { face = n; into = vn; }
  const slip = sub(sub(b.vel, mul(face, into)), mul(cross(b.spin, face), R));
  let need = mul(slip, B.inertia / (1 + B.inertia));
  const size = len(need), most = spec.grip * (1 + rebound) * -into;
  if (size > most && size > 0) need = mul(need, most / size);
  b.vel = sub(b.vel, add(mul(face, into * (1 + rebound)), need));
  b.spin = add(b.spin, mul(cross(face, need), 1 / (B.inertia * R)));
  const out = dot(b.vel, n);
  if (out < 0) b.vel = sub(b.vel, mul(n, out));
}
const PAD = V(R, R, R), BOX = Court.panels.map(p => [sub(p.min, PAD), add(p.max, PAD)]);
export const BallSim = {
  STEP,
  new: (pos, vel = V(), spin = V()) => ({ pos, vel, spin }),
  clone: b => ({ pos: b.pos, vel: b.vel, spin: b.spin }),
  fly(b, dt) { b.pos = add(b.pos, advance(b, dt)); },
  step(b, dt, contacts) {
    let move = advance(b, dt), left = 1;
    for (let k = 0; k < 8; k++) {
      let t = 1, normal = UP, surface = '', name = '';
      const p = b.pos, q = add(p, move);
      if (q.y < R && move.y < 0) { t = clamp((R - p.y) / move.y, 0, 1); surface = Court.inside(p.x, p.z) ? 'turf' : 'floor'; name = 'Ground'; }
      if (Math.min(p.z, q.z) < .05 && Math.max(p.z, q.z) > -.05 && Math.min(p.y, q.y) < 1.1) {
        const s = sweep(p, move, V(-C.halfWidth, -1, -NET_HALF - R), V(C.halfWidth, Court.netHeight(p.x) + R, NET_HALF + R));
        if (s && s.t < t) { t = s.t; normal = s.n; surface = 'net'; name = 'Net'; }
      }
      if (Math.max(abs(p.x), abs(q.x)) > C.halfWidth - .1 || Math.max(abs(p.z), abs(q.z)) > C.halfLength - .1)
        for (let i = 0; i < BOX.length; i++) { const s = sweep(p, move, BOX[i][0], BOX[i][1]); if (s && s.t < t) { t = s.t; normal = s.n; surface = Court.panels[i].surface; name = Court.panels[i].name; } }
      if (surface === '') { b.pos = q; return; }
      if (name === 'Ground') normal = UP;
      b.pos = add(add(p, mul(move, t)), mul(normal, SKIN));
      const speed = -dot(b.vel, normal);
      if (surface === 'net') {
        const h = Court.netHeight(b.pos.x);
        if (normal.y > .5 || (normal.z !== 0 && b.pos.y > h - .015)) { b.pos = V(b.pos.x, h + R + SKIN, b.pos.z); b.vel = V(b.vel.x * .7, abs(b.vel.y) * .35 + .9, b.vel.z * .6); surface = 'tape'; }
        else b.vel = add(mul(sub(b.vel, mul(normal, dot(b.vel, normal))), .25), mul(normal, speed * .1));
        b.spin = mul(b.spin, .3);
      } else bounce(b, normal, surface);
      if (contacts && speed > .25) contacts.push({ surface, name, pos: b.pos, normal, speed });
      left *= 1 - t;
      if (left <= 1e-6) return;
      move = mul(b.vel, dt * left);
    }
  },
  predict(b, seconds, visit, dt = STEP) {
    const copy = BallSim.clone(b);
    for (let t = 0; t < seconds;) { const hits = []; BallSim.step(copy, dt, hits); t += dt; if (visit(copy, t, hits)) break; }
    return copy;
  },
};

// ---- Shots
const K = (label, soft, hard, top, side, clear, depth, risk) => ({ label, soft, hard, top, side, clear, depth, risk });
function flight(from, vel, spin) {
  const b = BallSim.new(from, vel, spin); let t = 0, clear = Infinity;
  while (t < 5) {
    const was = b.pos;
    BallSim.fly(b, 1 / 120); t += 1 / 120;
    if ((was.z > 0) !== (b.pos.z > 0)) { const p = add(was, mul(sub(b.pos, was), was.z / (was.z - b.pos.z))); clear = p.y - R - Court.netHeight(p.x); }
    if (b.pos.y <= R && b.vel.y < 0) return [add(was, mul(sub(b.pos, was), (was.y - R) / Math.max(1e-6, was.y - b.pos.y))), clear, t];
  }
  return [b.pos, clear, t];
}
export const Shots = {
  kinds: {
    forehand: K('Forehand', 11, 19, 90, 0, .25, 7.6, .4), backhand: K('Backhand', 10.5, 17.5, 40, 0, .25, 7.4, .4), slice: K('Slice', 9.5, 15, -110, 0, .2, 7.6, .35), return: K('Return', 10.5, 17, 30, 0, .3, 7.4, .4),
    volley: K('Volley', 11, 18, -60, 0, .15, 7.6, .3), block: K('Block volley', 8.5, 11, -30, 0, .2, 6.4, .15), half: K('Half-volley', 8.5, 13, 10, 0, .25, 6.6, .6), lob: K('Lob', 6.2, 7.6, -20, 0, 2.6, 8.4, .35),
    serveFlat: K('Flat serve', 13, 19, 0, 0, .12, 5.6, .5), serveSlice: K('Slice serve', 11, 16, -70, 90, .12, 5.8, .4),
  },
  choose(m) {
    if (m.wantLob) return 'lob';
    if (!m.bounced) return m.charge < .15 || m.speed > 17 ? 'block' : 'volley';
    if (m.sinceBounce < .13 && m.height < .55) return 'half';
    if (m.isReturn) return 'return';
    if (m.wantSlice) return 'slice';
    return m.side >= 0 ? 'forehand' : 'backhand';
  },
  solve(from, target, speed, top, side, clear) {
    const flat = V(target.x - from.x, 0, target.z - from.z), dist = len(flat), dir = mul(flat, 1 / Math.max(dist, 1e-3));
    let best = null, h = speed;
    for (let i = 0; i < 16; i++) {
      let aim = dir; const t = dist / h; let vy = (R - from.y + .5 * G * t * t) / t;
      const spin = add(mul(cross(UP, dir), top), mul(UP, side)); let land = from, gap = 0, time = 0, err = Infinity;
      const go = y => add(mul(aim, h), mul(UP, y));
      for (let j = 0; j < 9; j++) {
        [land, gap, time] = flight(from, go(vy), spin);
        const off = sub(land, from), along = dot(off, dir), wide = sub(off, mul(dir, along));
        err = abs(along - dist) + Math.hypot(wide.x, wide.z);
        if (err < .02) break;
        const slope = (dot(sub(flight(from, go(vy + .05), spin)[0], from), dir) - along) / .05;
        if (slope < .02) break;
        vy += clamp((dist - along) / slope, -3, 3);
        aim = sub(aim, mul(V(wide.x, 0, wide.z), 1 / Math.max(1, along))); aim = mul(aim, 1 / len(aim));
      }
      const ok = err < .15 && ((from.z > 0) === (target.z > 0) || gap >= clear), found = { vel: go(vy), spin, clear: gap, time, ok };
      if (ok) return found;
      if (err < .15 && (!best || gap > best.clear)) best = found;
      h *= err >= .15 && dot(sub(land, from), dir) < dist ? 1.07 : .92;
    }
    return best || { vel: add(mul(dir, h), mul(UP, 5)), spin: V(), clear: 0, time: 0, ok: false };
  },
  miss(vel, kind, timing, stretch, charge, hand, assist) {
    const cost = (.5 + kind.risk) * (.7 + .6 * charge) * assist, yaw = rad(9) * timing * abs(timing) * cost * hand;
    const pitch = rad(5) * (timing * timing * -Math.sign(timing) + stretch * stretch * .8) * cost, pace = 1 - .25 * stretch * stretch - .15 * timing * timing;
    const c = Math.cos(yaw), s = Math.sin(yaw), v = V(vel.x * c + vel.z * s, vel.y, -vel.x * s + vel.z * c), flat = Math.hypot(v.x, v.z);
    const angle = Math.atan2(v.y, flat) + pitch, size = len(v) * pace, k = size * Math.cos(angle) / Math.max(flat, 1e-3);
    return V(v.x * k, size * Math.sin(angle), v.z * k);
  },
};

// ---- Swing
const ground = h => h.surface === 'turf' || h.surface === 'floor';
export const Swing = {
  sideOf: (ballX, playerX, facing, hand) => (ballX - playerX) * facing * hand,
  distance: (p, a) => Math.hypot(p.x - a.x, p.z - a.z),
  plan(ball, player, facing, bounces, sinceBounce, wait) {
    let best = null, bestCost = Infinity, count = bounces, since = sinceBounce;
    const consider = (b, t) => {
      if (b.pos.z * facing < .05 || count > 1 || (wait && count === 0)) return;
      const d = Swing.distance(b.pos, player);
      if (d > P.reach || b.pos.y > P.reachHigh) return;
      const ahead = (player.z - b.pos.z) * facing, cost = abs(d - P.idealSide) + abs(b.pos.y - .95) * .35 + Math.max(0, .15 - ahead) * .6 + t * .15;
      if (cost < bestCost) { bestCost = cost; best = { time: t, ball: BallSim.clone(b), timing: 0, stretch: clamp((abs(d - P.idealSide) - .3) / .35, 0, 1), side: 0, bounced: count > 0, sinceBounce: since }; }
    };
    consider(ball, 0);
    BallSim.predict(ball, P.planAhead, (b, t, hits) => { since += STEP; for (const h of hits) if (ground(h)) { count++; since = 0; } consider(b, t); return count > 1; });
    if (best) best.timing = clamp((best.time - P.swingLead) / P.swingWindow, -1, 1);
    return best;
  },
  meet(ball, player, facing, bounces, hand) {
    let at = null, bestCost = Infinity, count = bounces;
    BallSim.predict(ball, 4, (b, t, hits) => {
      for (const h of hits) if (ground(h)) count++;
      if (count === 1 && b.pos.z * facing > .5 && b.pos.y > .35 && b.pos.y < 1.5) {
        const spot = V(b.pos.x - P.idealSide * facing * hand, 0, b.pos.z + .25 * facing), late = Math.max(0, Swing.distance(spot, player) / P.speed - t), cost = abs(b.pos.y - .9) + late * 6 + t * .05;
        if (cost < bestCost) { bestCost = cost; at = spot; }
      }
      return count > 1;
    }, 1 / 120);
    return at;
  },
};

// ---- Rally and serve calls
export const Rally = {
  new: () => ({ hitter: 0, bounces: 0, over: true }),
  hit(s, side) { s.hitter = side; s.bounces = 0; s.over = false; },
  contact(s, c) {
    if (s.over || !s.hitter) return null;
    const mine = (c.pos.z > 0 ? 1 : -1) === s.hitter, end = (winner, reason) => { s.over = true; return { over: true, winner, reason }; };
    if (ground(c)) {
      if (mine) return s.bounces === 0 ? end(-s.hitter, 'short') : end(s.hitter, 'back over the net');
      if (++s.bounces === 1) return c.surface === 'floor' ? end(-s.hitter, 'out') : { over: false, winner: 0, reason: 'in' };
      return end(s.hitter, 'second bounce');
    }
    if ((c.surface === 'glass' || c.surface === 'mesh') && s.bounces === 0) { if (!mine) return end(-s.hitter, 'wall before bounce'); if (c.surface === 'mesh') return end(-s.hitter, 'own mesh'); }
    return null;
  },
};
export const Serve = {
  stance: (side, right) => V((right ? 1 : -1) * side * 1.6, 0, side * (C.serviceLine + .55)),
  box: (side, right) => (right ? -1 : 1) * side,
  drop: (p, side, hand) => BallSim.new(V(p.x + .45 * side * hand, 1.05, p.z - .3 * side), V(0, -1.2, 0)),
  checkStrike(ball, bounced, player, side, right) {
    if (bounced === 0) return 'Let the ball bounce first';
    if (bounced > 1) return 'The ball bounced twice';
    if (ball.y - R > P.waist) return 'Hit it at or below the waist';
    if (player.z * side < C.serviceLine) return 'Stay behind the service line';
    if (ball.z * side < C.serviceLine) return 'The ball crossed the service line';
    const half = (right ? 1 : -1) * side;
    return ball.x * half < 0 || player.x * half < 0 ? 'Stay on your side of the centre line' : null;
  },
  begin: (side, right) => ({ side, box: Serve.box(side, right), tape: false, bounced: false, verdict: null, reason: '' }),
  contact(s, c) {
    if (s.verdict) return null;
    const say = (v, why) => { s.verdict = v; s.reason = why; return v; }, over = c.pos.z * s.side < 0, fine = () => say(s.tape ? 'let' : 'good', s.tape ? 'Net: serve again' : 'Good serve');
    if (c.surface === 'tape') s.tape = true;
    else if (c.surface === 'net') return say('fault', 'Net');
    else if (ground(c)) {
      if (s.bounced) return fine();
      const e = C.lineWidth / 2 + R;
      if (!(over && abs(c.pos.z) <= C.serviceLine + e && c.pos.x * s.box >= -e && abs(c.pos.x) <= C.halfWidth)) return say('fault', over ? 'Outside the service box' : 'Did not cross the net');
      s.bounced = true;
    } else if (!s.bounced) return say('fault', 'Wall before the bounce');
    else if (c.surface === 'mesh') return say('fault', 'Touched the mesh');
    else return fine();
    return null;
  },
};

// ---- Practice balls and the stand-in partner
const D = (id, label, hint, rally, from, target, jitter, speed, top, clear) => ({ id, label, hint, rally, from, target, jitter, speed, top, clear });
export const Drills = [
  D('rally', 'Rally', 'Keep the ball going', true, [0, 1, -7], [1.2, 6.3], [1.6, .6], 11, 20, .5),
  D('volley', 'At the net', 'Stand 2-3 m from the net and hit before the bounce', false, [0, 1, -7], [.8, 7], [.8, .5], 12, 0, .7),
  D('back', 'Back glass', 'Let it pass, turn with it, and hit it as it comes back off the glass', false, [0, 1.2, -7], [1.4, 7.6], [1.2, .3], 13, -20, .4),
  D('side', 'Side glass', 'It bounces, then comes off the side glass towards the middle', false, [-3.2, 1.1, -6], [4, 6.9], [.15, .2], 13, 0, .35),
  D('corner', 'Double glass', 'Side glass, then back glass. Give it space and wait', false, [-3.4, 1.2, -6], [3.7, 7], [.15, .15], 15, 0, .3),
  D('lob', 'Lobs', 'High and deep: drop back early and use the glass', false, [0, .9, -6.5], [1, 6.5], [1.6, .4], 6.6, 20, 2.6),
  D('return', 'Return of serve', 'Let the serve bounce, then send it back', false, [-1.2, .8, -7.4], [2.4, 5.2], [1, .4], 14, -20, .12),
];
export const Partner = {
  SPEED: 5.2,
  plan(ball, at) {
    let best = null, cost = Infinity, bounces = 0;
    BallSim.predict(ball, 4.5, (b, t, hits) => {
      for (const h of hits) { if (ground(h)) bounces++; if (bounces === 0 && h.surface !== 'tape') bounces = 9; }
      if (bounces === 1 && b.pos.z < -.8 && abs(b.pos.x) < C.halfWidth && b.pos.y > .3 && b.pos.y < 1.8) {
        const spot = V(clamp(b.pos.x + (b.pos.x > at.x ? -.7 : .7), -4.6, 4.6), 0, clamp(b.pos.z - .2, -9.6, -1)), need = len(sub(spot, at)) / Partner.SPEED;
        if (need <= t - .1) { const c = abs(b.pos.y - .95) + need * .1; if (c < cost) { cost = c; best = { time: t, spot, ball: b.pos }; } }
      }
      return bounces > 1;
    }, 1 / 120);
    return best;
  },
  launch(from, target, speed, top, clear) { const s = Shots.solve(from, target, speed, top, 0, clear); return BallSim.new(from, s.vel, s.spin); },
};

// ---- Camera
export const CameraMath = {
  modes: { Full: { strength: 1, maxSpeed: 7.5, limit: Math.PI }, Soft: { strength: .75, maxSpeed: 4, limit: rad(125) }, Off: { strength: 0, maxSpeed: 4, limit: Math.PI } },
  wrap: a => mod(a + Math.PI, 2 * Math.PI) - Math.PI,
  damp(now, goal, vel, time, most, dt) {
    const w = 2 / Math.max(time, 1e-3), x = w * dt, decay = 1 / (1 + x + .48 * x * x + .235 * x * x * x), gap = clamp(now - goal, -most * time, most * time), temp = (vel + w * gap) * dt;
    return [now - gap + (gap + temp) * decay, (vel - w * temp) * decay];
  },
  goal(eye, ball, mode, was) {
    const d = sub(ball, eye), flat = Math.hypot(d.x, d.z); let yaw = Math.atan2(-d.x, -d.z); const pitch = Math.atan2(d.y, Math.max(flat, .35));
    if (abs(yaw) > rad(140) && yaw * was < 0 && abs(was) > rad(40)) yaw += was > 0 ? 2 * Math.PI : -2 * Math.PI;
    return [clamp(yaw * mode.strength, -mode.limit - .7, mode.limit + .7), clamp(pitch * mode.strength * .8, rad(-50), rad(60))];
  },
};

// ---- One practice session (padel/src/client/Practice.luau)
const WHY = { short: 'It did not reach the other side', out: 'Out', 'back over the net': 'It came back over the net', 'second bounce': 'Second bounce', 'wall before bounce': 'Out: the wall before the ground', 'own mesh': 'Your own mesh is not allowed' };
export class Practice {
  constructor(emit, random = Math.random) {
    Object.assign(this, { emit: (kind, d = {}) => emit({ kind, ...d }), rnd: (a, b) => a + (b - a) * random(), ball: null, rally: Rally.new(), serve: null, stage: '', fromRight: true, attempt: 1, bounces: 0, since: 9, acc: 0, count: 0, best: 0, wait: 0,
      drill: Drills[0], partnerAt: V(0, 0, -7), partnerTo: V(0, 0, -7), reply: null, hit: null, feed: 0, assisted: true, hand: 1, last: null });
  }
  newBall() {
    const d = this.drill;
    this.ball = this.serve = this.reply = this.hit = null; this.stage = ''; this.partnerTo = V(d.from[0], 0, d.from[2]); this.feed = .9; this.wait = 0; this.count = 0;
    this.emit('feed', { label: d.label, hint: d.hint });
  }
  startServe() {
    this.ball = this.reply = this.hit = null; this.feed = this.wait = 0; this.stage = 'ready';
    this.emit('stance', { at: Serve.stance(1, this.fromRight), attempt: this.attempt, right: this.fromRight });
  }
  launch(ball, side) { this.ball = ball; this.last = ball.pos; this.bounces = 0; this.since = 9; Rally.hit(this.rally, side); }
  press(player) {
    if (this.stage !== 'ready') return;
    this.stage = 'dropped'; this.ball = Serve.drop(player, 1, this.hand); this.last = this.ball.pos; this.bounces = 0; this.since = 9; this.rally.over = true;
  }
  release(i) {
    if (this.stage === 'dropped') return this.hitServe(i);
    if (!this.ball || this.hit || this.rally.over || this.rally.hitter !== -1) return;
    const ret = this.drill.id === 'return', plan = Swing.plan(this.ball, i.player, 1, this.bounces, this.since, ret);
    if (!plan) return this.emit('whiff');
    const side = plan.side = Swing.sideOf(plan.ball.pos.x, i.player.x, 1, this.hand);
    const name = Shots.choose({ height: plan.ball.pos.y, bounced: plan.bounced, sinceBounce: plan.sinceBounce, side, wantLob: i.lob, wantSlice: i.slice, isReturn: ret && this.count === 0, charge: i.charge, speed: len(plan.ball.vel) });
    this.hit = { left: plan.time, plan, name, intent: i };
    this.emit('swing', { time: plan.time, at: plan.ball.pos, side });
  }
  strike(h) {
    const kind = Shots.kinds[h.name], i = h.intent, from = this.ball.pos, target = V(i.aimX * 4.3, 0, -clamp(kind.depth + (i.aimZ - .5) * 4, 2.2, 9.3));
    const s = Shots.solve(from, target, lerp(kind.soft, kind.hard, i.charge), kind.top * (kind.top > 0 && i.slice ? 0 : 1), kind.side, kind.clear);
    const vel = Shots.miss(s.vel, kind, h.plan.timing, h.plan.stretch, i.charge, this.hand * (h.plan.side >= 0 ? 1 : -1), this.assisted ? .45 : 1);
    this.launch(BallSim.new(from, vel, s.spin), 1); this.count++;
    this.emit('hit', { mine: true, at: from, label: kind.label, timing: h.plan.timing, power: len(vel) });
    this.reply = null;
    if (this.drill.rally) { const r = Partner.plan(this.ball, this.partnerAt); if (r) { this.reply = { left: r.time }; this.partnerTo = r.spot; } }
  }
  hitServe(i) {
    const b = this.ball;
    const wrong = this.bounces === 0 ? 'Too soon: let the ball bounce, then let go' : Swing.distance(b.pos, i.player) > P.reach ? 'Too far from the ball' : Serve.checkStrike(b.pos, this.bounces, i.player, 1, this.fromRight);
    if (wrong) { this.stage = 'ready'; this.ball = null; return this.emit('serveAgain', { why: wrong }); }
    const kind = Shots.kinds[i.slice ? 'serveSlice' : 'serveFlat'], box = Serve.box(1, this.fromRight);
    const target = V(box * lerp(.6, 4.4, clamp(.5 + i.aimX * box * .5, 0, 1)), 0, -clamp(kind.depth + (i.aimZ - .5) * 1.6, 3.5, 6.5));
    const s = Shots.solve(b.pos, target, lerp(kind.soft, kind.hard, this.assisted ? .55 : i.charge), kind.top, kind.side * this.hand, kind.clear), timing = clamp(b.vel.y / 3.2, -1, 1);
    const vel = Shots.miss(s.vel, kind, timing, 0, .5, this.hand, this.assisted ? .4 : 1), at = b.pos;
    this.launch(BallSim.new(at, vel, s.spin), 1); this.serve = Serve.begin(1, this.fromRight); this.stage = 'flying';
    this.emit('swing', { time: .05, at, side: 1 }); this.emit('hit', { mine: true, at, label: kind.label, timing, power: len(vel) });
  }
  touched(c) {
    this.emit('touch', c);
    if (c.name === 'Ground') { this.bounces++; this.since = 0; }
    if (this.serve) {
      const v = Serve.contact(this.serve, c);
      if (v) {
        this.emit('serveResult', { verdict: v, why: this.serve.reason });
        if (v === 'good' || (v === 'fault' && this.attempt === 2)) { this.fromRight = !this.fromRight; this.attempt = 1; } else if (v === 'fault') this.attempt = 2;
        this.serve = null; this.stage = 'done'; this.rally.over = true; this.wait = 1.6;
      }
      return;
    }
    const r = Rally.contact(this.rally, c);
    if (r && r.over) { this.hit = null; this.best = Math.max(this.best, this.count); this.emit('over', { why: WHY[r.reason] || r.reason, count: this.count, best: this.best }); this.wait = 1.7; }
  }
  tick() {
    const b = this.ball;
    if (b) {
      this.last = b.pos; const hits = []; BallSim.step(b, STEP, hits); this.since += STEP;
      for (const c of hits) this.touched(c);
      if (this.ball && this.hit && (this.hit.left -= STEP) <= 0) { const h = this.hit; this.hit = null; this.strike(h); }
      if (this.ball && this.reply && (this.reply.left -= STEP) <= 0) {
        this.reply = null;
        if (!this.rally.over) {
          const deep = this.rnd(0, 1) < .3, at = this.ball.pos, target = V(this.rnd(-3, 3), 0, deep ? 7.5 : this.rnd(5.4, 6.8));
          this.launch(Partner.launch(at, target, deep ? 12.5 : 11, deep ? -20 : 20, .45), -1); this.partnerTo = V(0, 0, -7); this.emit('hit', { mine: false, at, power: 12 });
        }
      }
    }
    const gap = sub(this.partnerTo, this.partnerAt), far = len(gap), go = Partner.SPEED * STEP;
    this.partnerAt = far <= go ? this.partnerTo : add(this.partnerAt, mul(gap, go / far));
  }
  update(dt) {
    this.acc = Math.min(this.acc + dt * (this.assisted ? Config.Sim.assistedPace : 1), .1);
    while (this.acc >= STEP) { this.acc -= STEP; this.tick(); }
    if (this.feed > 0 && (this.feed -= dt) <= 0) {
      const d = this.drill, from = V(...d.from);
      this.launch(Partner.launch(from, V(d.target[0] + this.rnd(-1, 1) * d.jitter[0], 0, d.target[1] + this.rnd(-1, 1) * d.jitter[1]), d.speed, d.top, d.clear), -1);
      this.emit('hit', { mine: false, at: from, power: d.speed });
    }
    if (this.wait > 0 && (this.wait -= dt) <= 0) this.stage === 'done' ? this.startServe() : this.newBall();
    if (this.stage === 'dropped' && this.bounces > 1) { this.stage = 'ready'; this.ball = null; this.emit('serveAgain', { why: 'The ball bounced twice: hold again to drop it' }); }
  }
  seen() { return this.ball ? add(this.last, mul(sub(this.ball.pos, this.last), this.acc / STEP)) : null; }
}
