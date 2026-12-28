// Cars as things in the world: solid to stand on, able to knock you down, and light enough to kick, hook and throw.
import * as THREE from '../vendor/three.module.min.js';
import { EXT, G } from './citydata.js';
import { U } from './gfx.js';
import { POSE } from './rig.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a), HALF = 0.95;
// half width, back, front, body height, then the cabin: back, front, height
const SPEC = [[0.93, -2.38, 2.36, 1, -1.35, 0.7, 1.46], [0.96, -2.33, 2.36, 1.1, -2.25, 0.8, 1.78], [0.93, -2.2, 2.28, 0.98, -1.15, 0.55, 1.28], [1, -2.63, 2.68, 1, -2.6, 1.75, 2.2], [1.13, -4.01, 3.08, 1.2, -4, 1, 3], [1.27, -5.86, 6.11, 3.05]];
const HEAVY = ty => ty > 3, LIFT = 0.42, PALM = 0.055, REST = 1.83; // REST: how high above the ground the palms sit with a car overhead
const ease = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }, mix = (a, b, k) => a + (b - a) * k, turnBy = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export class Traffic {
  constructor(o) { Object.assign(this, o); this.cars = new Map(); this.loose = []; this.boxes = []; this.guests = []; this.held = null; this.after = 0; this.pt = 0; this.pn = 0; this.cool = 0; this.blow = null; this.honkT = 0; this.near = []; this.hint = ''; this.life.loose = this.loose; this.pl.extra = this.boxes; this.thrown = 0; }
  lift(x, z) { const w = U.uWave.value; return Math.hypot(x - w.x, z - w.y) < w.z ? LIFT : 0; }
  // axis-aligned boxes for one vehicle; a car parked at an angle is covered by three short ones
  shape(e, S, y, straight) {
    const s = e.dx, c = e.dz, parts = straight ? [[S[1], S[2], S[3]], ...(S[4] !== undefined ? [[S[4], S[5], S[6]]] : [])] : [0, 1, 2].map(i => { const L = (S[2] - S[1]) / 3; return [S[1] + L * i, S[1] + L * (i + 1), S[4] !== undefined && i === 1 ? S[6] : S[3]]; });
    e.b ||= []; e.b.length = parts.length;
    parts.forEach(([a, b, h], i) => { const m = (a + b) / 2, l = (b - a) / 2, x = e.x + s * m, z = e.z + c * m, ex = Math.abs(s) * l + Math.abs(c) * S[0] * (straight ? 1 : 0.8), ez = Math.abs(c) * l + Math.abs(s) * S[0] * (straight ? 1 : 0.8), q = e.b[i] ||= { car: e }; q.x0 = x - ex; q.x1 = x + ex; q.z0 = z - ez; q.z1 = z + ez; q.y0 = y; q.y1 = y + h; });
  }
  sync(dt) {
    const p = this.pl.p, w = this.life.w.find(a => a.kind === 'cars'), o = w?.cur, seen = this.cars; this.boxes.length = 0; for (const e of seen.values()) e.live = false;
    const put = (id, x, y, z, dx, dz, v, ty, S, k = 1) => { let e = seen.get(id); if (!e) seen.set(id, e = { id, x, y, z, mx: 0, my: 0, mz: 0 }); e.mx = x - e.x; e.my = y - e.y; e.mz = z - e.z; if (Math.abs(e.mx) + Math.abs(e.mz) > 6) e.mx = e.my = e.mz = 0; Object.assign(e, { x, y, z, dx, dz, v, ty, S, live: true }); this.shape(e, S, y, true); if (k > 0.9) this.boxes.push(...e.b); return e; };
    if (o) for (let a = 0; a < o.length; a += 7) { const x = o[a], z = o[a + 1]; if (Math.abs(x - p.x) > 75 || Math.abs(z - p.z) > 75) continue; const id = o[a + 5]; if (this.life.hide.has(id)) continue; const t = o[a + 4], ty = Math.floor(t) % 10, e = put(id, x, this.lift(x, z), z, o[a + 2], o[a + 3], o[a + 6], ty, SPEC[ty], t % 1); e.liv = Math.floor(t / 10); }
    for (const g of this.guests) if (Math.abs(g.x - p.x) < 75 && Math.abs(g.z - p.z) < 75) { const e = put(g.id, g.x, g.y, g.z, g.dx, g.dz, g.v, 9, g.S); e.guest = true; }
    for (const [k, e] of seen) if (!e.live) seen.delete(k);
    for (const e of this.loose) { e.mx = e.my = e.mz = 0; if (e === this.held || Math.hypot(e.vx, e.vz) > 9 || e.y > e.fl + 0.5) continue; const S = SPEC[e.ty], up = Math.cos(e.roll) < 0; this.shape(e, up ? [S[0], S[1], S[2], S[6] || S[3]] : S, e.y, Math.abs(e.dx * e.dz) < 0.12); this.boxes.push(...e.b); }
  }
  // whoever stands on a car goes where it goes
  carry() {
    const p = this.pl, e = p.state === 'wall' ? p.wallBox?.car : ['ground', 'perch'].includes(p.state) ? p.ride : null; this.riding = null; if (p.state === 'wall' && e && !(e.live || this.loose.includes(e))) p.set('air'); if (!e || !(e.live || this.loose.includes(e))) { p.ride = null; return; }
    p.p.x += e.mx; p.p.y += e.my; p.p.z += e.mz; this.riding = e; if (p.state !== 'wall' && p.safe.y > 3) p.safe.y = Math.max(p.safe.y, 3);
  }
  runOver(dt) {
    const p = this.pl, c = this.combat; if (!['ground', 'air'].includes(p.state) || c.inv > 0 || c.downed || p.locked > 0) return;
    for (const e of this.cars.values()) {
      if (e.guest || e.v < 4.5 || p.p.y - HALF > e.y + e.S[3] * 0.8 || p.p.y + HALF < e.y) continue; const x = p.p.x - e.x, z = p.p.z - e.z, al = x * e.dx + z * e.dz, off = Math.abs(x * e.dz - z * e.dx); if (off > e.S[0] + 0.3 || al < e.S[2] - 1 || al > e.S[2] + 0.6 + e.v * dt * 3) continue;
      if (p.v.x * e.dx + p.v.z * e.dz > e.v - 2) continue; // running along with it is fine
      c.hurtHero(12, V(e.x, 0, e.z), true); c.inv = Math.max(c.inv, 0.8); p.set('air'); p.p.y += 0.1; p.v.set(e.dx * e.v * 0.9 + R(-2, 2), 9, e.dz * e.v * 0.9 + R(-2, 2)); this.snd.play('crash', 0.7); this.snd.play('horn'); this.fx.dust(V(p.p.x, p.p.y - 0.9, p.p.z), 12, 4); c.shake(0.8); return;
    }
  }
  honk(dt) {
    this.honkT -= dt; const p = this.pl.p; if (this.honkT > 0 || p.y - HALF > 1.2) return;
    for (const e of this.cars.values()) { if (e.guest || e.v > 3) continue; const x = p.x - e.x, z = p.z - e.z, al = x * e.dx + z * e.dz - e.S[2]; if (al > 0 && al < 6 && Math.abs(x * e.dz - z * e.dx) < 1.7) { this.snd.play('horn', 0.8); this.honkT = R(1.8, 3.6); return; } }
  }
  mid(e) { return V(e.x, e.y + 0.8, e.z); }
  aimed() {
    const o = this.cam.position, f = this.combat.aim, p = this.pl.p; let b = null, s = 1e9;
    for (const e of [...this.cars.values(), ...this.loose]) { if (e.guest || e === this.held) continue; const m = this.mid(e), d = m.distanceTo(p); if (d > 24) continue; const q = m.clone().sub(o), a = Math.acos(Math.max(-1, Math.min(1, q.dot(f) / q.length()))); if (a > 0.36 && d > 5) continue; if (e === this.riding) continue; const k = a * 12 + d * 0.3; if (k < s && this.city.clear(p, m, 1.5)) { s = k; b = e; b.a = a; } } return b;
  }
  // out of the traffic and into our hands
  take(e) {
    if (this.loose.includes(e)) return e; this.life.hide.add(e.id); this.life.post('cars', { take: e.id }); this.cars.delete(e.id);
    const l = { id: e.id, ty: e.ty, liv: e.liv, x: e.x, y: e.y, z: e.z, yaw: Math.atan2(e.dx, e.dz), dx: e.dx, dz: e.dz, roll: 0, vx: e.dx * e.v, vy: 0, vz: e.dz * e.v, wy: 0, wr: 0, t: 0, alarm: 6, fl: 0, hit: new Set(), hp: HEAVY(e.ty) ? 220 : 100, dent: [0, 0, 0, 0], wear: 0 }; this.loose.push(l);
    if (this.loose.length > 12) { const far = this.loose.filter(a => a !== l && a !== this.held).sort((a, b) => b.t - a.t)[0]; if (far) this.give(far); } return l;
  }
  give(e) { const i = this.loose.indexOf(e); if (i >= 0) this.loose.splice(i, 1); this.life.hide.delete(e.id); this.life.post('cars', { give: e.id }); }
  // the closest point of a car's body to Kite, at chest height
  near1(e) { const p = this.pl.p; let b = null, d = 1e9; for (const q of e.b || []) { const x = Math.max(q.x0, Math.min(q.x1, p.x)), z = Math.max(q.z0, Math.min(q.z1, p.z)), k = Math.hypot(x - p.x, z - p.z); if (k < d) { d = k; b = V(x, Math.max(q.y0 + 0.35, Math.min(q.y1 - 0.1, p.y + 0.3)), z); } } return { at: b || this.mid(e), d }; }
  // jab, cross, then the big one that sends it flying
  punch(e) {
    const c = this.combat, p = this.pl, n = this.pt > 0 ? (this.pn + 1) % 3 : 0, { at, d } = this.near1(e); this.pn = n; this.pt = 1; this.cool = [0.25, 0.27, 0.5][n];
    const dir = V(at.x - p.p.x, 0, at.z - p.p.z); if (dir.length() < 0.05) dir.set(e.x - p.p.x, 0, e.z - p.p.z); dir.normalize(); p.yaw = Math.atan2(dir.x, dir.z); const m = [{ clip: 'jab', hit: 0.13, dur: 0.33 }, { clip: 'cross', hit: 0.14, dur: 0.36 }, { clip: 'lunge', hit: 0.17, dur: 0.46 }][n];
    c.act = { ...m, pose: POSE.guard(0), t: 0, free: true, k: 30 }; this.blow = { t: m.hit, T: m.hit, e, n, dir, at, step: Math.min(2.2, Math.max(0, d - 0.62)) }; this.snd.play('whiff');
  }
  land(w) {
    const c = this.combat, k = c.storm.on ? 2 : 1, n = w.n, e = w.e; if (!this.loose.includes(e) && !this.cars.has(e.id)) return; const l = this.take(e), big = HEAVY(l.ty) && !c.storm.on, last = n === 2, dir = w.dir, m = this.mid(l), at = this.near1(e).at;
    this.snd.play('crash', last ? 0.9 : 0.55); this.snd.play(last ? 'heavy' : 'hit'); c.stop = last ? 0.075 : 0.045; c.shake(last ? 0.65 : 0.35); this.fx.burst(at, last ? 34 : 18, last ? 10 : 7, { c: 0xffd9a0, k: 3.5, life: 0.35, size: 0.08, grav: 12 }); this.fx.burst(at, last ? 22 : 10, 5, { c: 0xcfe4ea, k: 1.5, life: 0.7, size: 0.06, grav: 16 });
    this.wreck(l, [13, 15, 30][n] * k, at, [1, 2, 3][n] + (k > 1 ? 1 : 0), last ? 1.6 : 1.2); const s = Math.sign(dir.z * l.dx - dir.x * l.dz) || 1, a = this.pl.p.x - m.x, b = this.pl.p.z - m.z; l.t = 0;
    if (last) { const f = big ? 0.22 : k > 1 ? 2 : 1; l.vx += dir.x * 16 * f; l.vz += dir.z * 16 * f; l.vy = 3.6 * f; l.wy = (b * dir.x - a * dir.z) * 0.4 * f; l.wr = (k > 1 ? 4.5 : 2.2) * s * f; c.score(15, 'Car punch'); if (Math.random() < 0.5) c.bark('Kite', 'car'); }
    else { const f = big ? 0.15 : 1; l.vx += dir.x * 1.5 * f; l.vz += dir.z * 1.5 * f; l.wr += 2.4 * s * f; }
  }
  // damage: crush the side that was hit, and light the fuse when there is nothing left
  wreck(e, hp, at, lv, fuse = 0.06) {
    if (at) { const x = at.x - e.x, z = at.z - e.z, S = SPEC[e.ty], al = (x * e.dx + z * e.dz) / S[2], ac = (x * e.dz - z * e.dx) / S[0], i = Math.abs(al) > Math.abs(ac) * 0.82 ? (al > 0 ? 0 : 1) : ac > 0 ? 2 : 3; e.dent[i] = Math.min(7, e.dent[i] + lv); }
    e.hp -= hp; if (e.hp <= 0 && !e.burnt && e.fuse === undefined) { e.fuse = fuse; if (fuse > 0.5) this.snd.play('horn', 0.5); } e.wear = e.dent[0] + e.dent[1] * 8 + e.dent[2] * 64 + e.dent[3] * 512 + (e.burnt ? 4096 : 0);
  }
  explode(e) {
    if (e.burnt) return; if (e === this.held) this.shrug(); const c = this.combat, m = this.mid(e), p = this.pl, big = HEAVY(e.ty), k = big ? 1.4 : 1; e.burnt = true; e.fuse = undefined; e.dent = e.dent.map(d => Math.max(d, 3 + (Math.random() * 4 | 0))); this.wreck(e, 0); e.alarm = 0; e.t = 0; e.hit.clear();
    e.vy = Math.max(e.vy, 0) + (big ? 4 : 8); e.vx *= 0.35; e.vz *= 0.35; e.wr = R(2, 5) * (Math.random() < 0.5 ? -1 : 1) * (big ? 0.3 : 1); e.wy = R(-2.5, 2.5) / k; const g = this.city.topAt(e.x, e.z, e.y + 0.9);
    this.blast.boom(m, m.y - g < 2.5 ? g : -50, [0x7d2a22, 0x2b4c66, 0xa9a59a, 0x8a6a22][e.id % 4 | 0], k); this.fx.burst(m, 70, 19, { c: 0xffa648, k: 5, life: 0.9, size: 0.11, grav: 13 }); this.fx.burst(m, 40, 13, { c: 0xd8ecf0, k: 1.6, life: 1, size: 0.06, grav: 16 });
    const d = m.distanceTo(p.p), far = Math.max(0, 1 - d / 75); this.snd.play('boom', 0.25 + 0.75 * far); if (far > 0) c.shake(1.3 * far * far); this.booms = (this.booms || 0) + 1;
    for (const q of c.list) { if (!q.alive) continue; const r = q.chest.distanceTo(m); if (r > 7.5 * k) continue; q.hurt(125 * (1 - r / (9 * k)), m, { heavy: true, launch: 9, push: 13 }); c.combo++; c.comboT = 3.2; c.score(40, 'Car blast'); }
    if (c.boss) for (const n of c.boss.nodes) if (n.alive && n.open && n.chest.distanceTo(m) < 6 && !e.shot) n.hurt();
    if (d < 5.2 * k && !c.downed) { c.hurtHero(15 * (1 - d / (7 * k)) + 4, m, true); if (['ground', 'air'].includes(p.state) && !(c.act && !c.act.free)) { const x = (p.p.x - m.x) / (d + 0.1), z = (p.p.z - m.z) / (d + 0.1); p.set('air'); p.p.y += 0.08; p.v.x += x * 11; p.v.z += z * 11; p.v.y = Math.max(p.v.y, 7); } }
    // shove whatever is parked around it
    for (const o of [...this.cars.values(), ...this.loose]) { if (o === e || o.guest || o === this.held) continue; const x = o.x - e.x, z = o.z - e.z, r = Math.hypot(x, z); if (r > 7 * k || Math.abs(o.y - e.y) > 3) continue; const l = this.take(o), f = (1 - r / (8 * k)) * (HEAVY(l.ty) ? 0.25 : 1); l.vx += x / (r + 0.1) * 7 * f; l.vz += z / (r + 0.1) * 7 * f; l.vy = 5 * f; l.wr = R(-3, 3) * f; l.t = 0; this.wreck(l, 55 * f, m, 2, R(0.3, 0.7)); }
  }
  hook(e) {
    const c = this.combat; this.pl.yaw = Math.atan2(e.x - this.pl.p.x, e.z - this.pl.p.z); if (HEAVY(e.ty) && !c.storm.on) { this.lines.fire(o => this.hero.hand(1, o), this.mid(e), { life: 0.5 }); this.snd.play('line'); c.pop('Too heavy to lift'); return; }
    const p = this.pl, l = this.held = this.take(e), d = this.mid(l).distanceTo(p.p); l.t = 0; l.alarm = 0; this.hold = 10; this.queued = false;
    const y = p.yaw + Math.PI / 2, s = Math.abs(turnBy(l.yaw, y)) < Math.PI / 2 ? 1 : -1; // whichever way round is the shorter turn
    this.L = { ph: 0, stride: 0, wide: 0.02, feet: [0, 0], hands: [], w: 1 };
    this.H = { ph: 'hook', t: 0, T: 0.42 + d * 0.014, from: [l.x, l.y, l.z], yaw0: l.yaw, s, y: 0, vy: 0, z: 0, roll: 0, vr: 0, pitch: 0, vp: 0, walk: 0, pv: p.v.clone(), yaw: p.yaw, under: this.under(l) };
    this.ropes = [1, -1].map(h => this.lines.fire(o => this.hero.hand(h, o), o => { if (this.held) this.spot(l, 0, 0.5, this.end(h) * 1.5, o); return o; }, { hold: true })); this.snd.play('line'); this.snd.play('crash', 0.3); c.act = { load: this.L, pose: POSE.idle(0), t: 0, dur: 1e9, free: true, k: 20 }; p.load = 1; this.carryPose(0);
  }
  end(h) { return h * this.H.s; } // which end of the car is on this hand's side
  // a point on the car, given across, up and along it, in the world
  spot(e, a, b, c, out = V()) {
    const cr = Math.cos(e.roll), sr = Math.sin(e.roll), p = e.pitch || 0, cp = Math.cos(p), sp = Math.sin(p), dx = e.dx, dz = e.dz, u = [-dz * sr - dx * sp * cr, cr * cp, dx * sr - dz * sp * cr], r = [dz * cr - dx * sp * sr, sr * cp, -dx * cr - dz * sp * sr]; b -= 0.75;
    return out.set(e.x + r[0] * a + u[0] * b + dx * cp * c, e.y + 0.75 + r[1] * a + u[1] * b + sp * c, e.z + r[2] * a + u[2] * b + dz * cp * c);
  }
  // height of the floor pan above the hands, read from the car's own model
  under(e) {
    const g = this.life.w.find(w => w.kind === 'cars')?.mesh.sets[e.ty]?.mid.geometry; if (!g) return 0.25; this.pans ||= new WeakMap(); if (this.pans.has(g)) return this.pans.get(g);
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count; let lo = 9; for (let i = 0; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map(k => I ? I.getX(i + k) : i + k), ax = P.getX(a), az = P.getZ(a), bx = P.getX(b), bz = P.getZ(b), cx = P.getX(c), cz = P.getZ(c), D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-7) continue; for (const z of [-0.3, 0.3]) { const u = ((bz - cz) * -cx + (cx - bx) * (z - cz)) / D, v = ((cz - az) * -cx + (ax - cx) * (z - cz)) / D; if (u < 0 || v < 0 || u + v > 1) continue; lo = Math.min(lo, u * P.getY(a) + v * P.getY(b) + (1 - u - v) * P.getY(c)); } }
    lo = lo > 1 ? 0.25 : lo; this.pans.set(g, lo); return lo;
  }
  drop() { this.ropes?.forEach(r => this.lines.drop(r)); this.ropes = null; const e = this.held; this.held = null; this.pl.load = 0; if (this.combat.act?.load === this.L) this.combat.act = null; if (e) { e.wr = 0; e.fl = 0; } return e; }
  // arms full and no longer able to hold on: tip it off to the front
  shrug() { const p = this.pl, H = this.H, e = this.drop(); if (!e) return; const f = [Math.sin(p.yaw), Math.cos(p.yaw)]; e.vx = p.v.x * 0.5 + f[0] * 5.5; e.vz = p.v.z * 0.5 + f[1] * 5.5; e.vy = 1.5; e.wr = this.fwd(e) * 0.8; e.t = 0; e.hit.clear(); if (H.ph !== 'hook' && !this.combat.act) this.follow(); }
  fwd(e) { return Math.sign(-e.dz * Math.sin(this.pl.yaw) + e.dx * Math.cos(this.pl.yaw)) || 1; } // the roll that tips the car away from Kite
  follow() { this.after = 0.42; this.L = { ...this.L, w: 0, hands: [] }; this.combat.act = { load: this.L, pose: POSE.heave, t: 0, dur: 0.42, free: true, k: 24 }; }
  // one frame of hauling, catching, carrying or throwing: where the car is, and what Kite's body does under it
  carryCar(e, dt) {
    const H = this.H, p = this.pl, c = this.combat, f = c.aim; H.t += dt; const feet = p.p.y - HALF, hs = p.hs; if (dt <= 0) return;
    // stand facing the shot; when walking the legs lead
    if (hs < 0.6 || H.ph === 'wind' || H.ph === 'heave') p.yaw += turnBy(p.yaw, Math.atan2(f.x, f.z)) * Math.min(1, dt * (H.ph === 'hold' ? 5 : 14));
    const k = Math.min(1, dt * 9), rel = turnBy(H.yaw, p.yaw); H.yaw += rel * k; const sway = rel * k / dt; // the car follows Kite's turn a moment late
    H.yaw = p.yaw - Math.max(-0.4, Math.min(0.4, turnBy(H.yaw, p.yaw))); const Y = H.yaw + Math.PI / 2 * H.s, fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
    const acc = (p.v.x - H.pv.x) * fx + (p.v.z - H.pv.z) * fz, dvy = p.v.y - H.pv.y; H.pv.copy(p.v);
    const top = feet + REST - H.under + PALM; let x, y, z, roll, pitch, yaw;
    if (H.ph === 'hook') { // cables bite, then the haul: up first, then over
      const u = (H.t - 0.13) / (H.T - 0.13), a = ease(u * 1.35), b = ease((u - 0.12) / 0.88), arc = Math.sin(Math.PI * Math.max(0, Math.min(1, u))); x = mix(H.from[0], p.p.x + fx * 0.05, b); z = mix(H.from[2], p.p.z + fz * 0.05, b); y = mix(H.from[1], top, a) + arc * 0.75; yaw = H.yaw0 + turnBy(H.yaw0, Y) * b;
      e.yaw = yaw; e.dx = Math.sin(yaw); e.dz = Math.cos(yaw); roll = -this.fwd(e) * arc * 0.42; pitch = arc * 0.22 * H.s;
      if (u >= 1) { H.ph = 'hold'; H.t = 0; H.vy = -6.4; H.vp = 1.6; H.vr = 1.2; this.ropes?.forEach(r => this.lines.drop(r)); this.ropes = null; this.snd.play('heavy'); this.snd.play('land', 1); this.snd.play('crash', 0.25); c.shake(0.55); this.fx.dust(V(p.p.x, feet + 0.05, p.p.z), 14, 5); for (let i = 0; i < 10; i++) this.fx.add(e.x + R(-1.6, 1.6), top + 0.1, e.z + R(-1, 1), R(-1, 1), R(-1, 0), R(-1, 1), { c: 0x9a8a70, k: 0.8, life: 0.7, size: 0.05, grav: 9 }); }
    } else {
      // springs: the knees and elbows take the weight, and the car rocks on the palms
      if (Math.abs(dvy) > 1.5) H.vy -= Math.max(-5, Math.min(5, dvy * 0.4)); const n = Math.ceil(dt / 0.008), q = dt / n, tired = Math.max(0, 1 - this.hold / 3), bob = p.state === 'ground' ? Math.min(1, hs / 1.5) : 0;
      const tr = Math.sin(this.L.ph * Math.PI * 2) * 0.05 * bob + Math.sin(e.t * 1.3) * 0.012 + Math.sin(e.t * 31) * 0.007 * tired, rr = Math.sin(e.t * 1.05 + 1) * 0.012 + Math.sin(e.t * 37) * 0.006 * tired - Math.max(-0.09, Math.min(0.09, acc / dt * 0.006)), yy = Math.sin(e.t * 2.1) * 0.012 - Math.abs(Math.sin(this.L.ph * Math.PI * 2)) * 0.045 * bob - tired * 0.05;
      for (let i = 0; i < n; i++) { H.vy += ((yy - H.y) * 130 - H.vy * 14) * q; H.y += H.vy * q; H.vp += ((tr - sway * 0.012 - H.pitch) * 60 - H.vp * 7) * q; H.pitch += H.vp * q; H.vr += ((rr - H.roll) * 60 - H.vr * 7) * q; H.roll += H.vr * q; } H.y = Math.max(-0.4, Math.min(0.1, H.y));
      let zz = 0.05, yo = 0, ro = 0;
      if (H.ph === 'wind') { const u = ease(H.t / 0.18); zz = mix(0.05, -0.4, u); yo = -0.2 * u; ro = -0.3 * u; if (H.t >= 0.18) { H.ph = 'heave'; H.t = 0; this.snd.play('zip'); } }
      else if (H.ph === 'heave') { const u = Math.min(1, H.t / 0.09); zz = mix(-0.4, 0.42, u * u); yo = mix(-0.2, 0.02, u); ro = mix(-0.3, 0.22, u); }
      H.z = zz; x = p.p.x + fx * zz; z = p.p.z + fz * zz; y = top + H.y + yo; yaw = Y; e.dx = Math.sin(yaw); e.dz = Math.cos(yaw); roll = this.fwd(e) * (H.roll + ro); pitch = H.pitch * H.s;
      if (H.ph === 'hold' && this.queued && H.t > 0.16) { H.ph = 'wind'; H.t = 0; }
    }
    Object.assign(e, { x, y, z, yaw, roll, pitch, dx: Math.sin(yaw), dz: Math.cos(yaw), vx: 0, vy: 0, vz: 0 }); this.carryPose(dt);
    if (H.ph === 'heave' && H.t >= 0.09) this.throw();
  }
  carryPose(dt) {
    const H = this.H, L = this.L, e = this.held, p = this.pl, hs = p.hs, s = Math.sin, sy = Math.sin(p.yaw), cy = Math.cos(p.yaw), X = V(cy, 0, -sy), F = V(sy, 0, cy);
    L.stride = Math.min(1, 0.42 + hs * 0.13); if (p.state === 'ground' && hs > 0.3) { const o = L.ph; L.ph = (L.ph + hs * dt / (L.stride / 0.6)) % 1; if (Math.floor(o * 2) !== Math.floor(L.ph * 2)) { this.snd.play('land', 0.28); this.fx.dust(V(p.p.x, p.p.y - 0.93, p.p.z), 2, 1.5); } } else L.ph = 0;
    const mv = Math.min(1, hs / 1.2), u = H.ph === 'hook' ? Math.max(0, Math.min(1, (H.t - 0.13) / (H.T - 0.13))) : 1, pull = H.ph === 'hook' ? ease(u / 0.3) * (1 - ease((u - 0.5) / 0.4)) : 0, hook = H.ph === 'hook' ? 1 - ease((u - 0.55) / 0.35) : 0;
    const w = H.ph === 'wind' ? ease(H.t / 0.18) : H.ph === 'heave' ? 1 - ease(H.t / 0.09) : 0, hv = H.ph === 'heave' ? ease(H.t / 0.09) : 0, dip = Math.max(0, -H.y), st = Math.max(hook * 0.9, w, hv);
    L.feet = [mix(0.05, 0.36, st), mix(-0.06, -0.34, st)]; L.wide = 0.1;
    const down = 0.07 + dip * 0.85 + pull * 0.2 + w * 0.2 + hv * 0.08 + mv * 0.03, back = -0.34 * pull - 0.24 * w + 0.36 * hv + 0.06 * mv, sw = s(L.ph * Math.PI * 2) * mv;
    this.combat.act.pose = { off: [sw * 0.035, -down, -0.14 * pull - 0.14 * w + 0.2 * hv], hips: [back + dip * 0.35, sw * 0.08, -sw * 0.04], spine: [-0.04 + dip * 0.2 - 0.1 * w + 0.12 * hv, -sw * 0.05, 0], chest: [-0.1 - 0.12 * w + 0.1 * hv, -sw * 0.04, sw * 0.03], head: [0.16 - back * 0.6 - dip * 0.2 + s(H.t * 1.4) * 0.02, s(H.t * 0.7) * 0.08 * (1 - st), 0], thL: [-0.35, 0, 0.12], shL: [0.75, 0, 0], ftL: [0.3, 0, 0], thR: [0.1, 0, -0.12], shR: [0.6, 0, 0], ftR: [0.4, 0, 0], grip: hook > 0.4 ? 1 : 0.06 };
    L.hands = [1, -1].map(h => {
      const up = V(0, 1, 0), c = this.end(h), at = this.spot(e, 0, H.under - PALM, c * 0.31), tip = this.spot(e, 0, 1.75, c * 0.31); up.copy(tip).sub(this.spot(e, 0, 0.75, c * 0.31)).normalize(); if (!hook) return { at, up, palm: 1 };
      // on the cable: arms thrown out towards the car, then dragged in to the ribs
      const sh = V(p.p.x, p.p.y + 0.43 - down, p.p.z).addScaledVector(X, h * 0.2).addScaledVector(F, back * 0.4), to = this.spot(e, 0, 0.5, c * 1.5).sub(sh).normalize(), rope = sh.clone().addScaledVector(to, mix(0.5, 0.27, pull)); rope.y -= pull * 0.16; rope.addScaledVector(X, h * 0.08 * pull); return { at: rope.lerp(at, 1 - hook), up, palm: 1 - hook };
    });
  }
  throw() {
    const e = this.drop(), c = this.combat, f = c.aim.clone(), from = V(e.x, e.y, e.z), sp = 40, t = [...c.list.filter(q => q.alive), ...(c.boss ? c.boss.nodes.filter(n => n.alive && n.open) : [])].map(q => ({ q, a: Math.acos(Math.max(-1, Math.min(1, q.chest.sub(this.cam.position).normalize().dot(f)))) })).filter(q => q.a < 0.3 && q.q.chest.distanceTo(from) < 60).sort((a, b) => a.a - b.a)[0];
    let d, up = 2.5; if (t) { d = t.q.chest.sub(from); const T = d.length() / sp; d.normalize(); up = 11 * T - 0.4 / Math.max(T, 0.1); } else { const h = this.city.ray(this.cam.position.x, this.cam.position.y, this.cam.position.z, f.x, f.y, f.z, 70), q = this.cam.position.clone().addScaledVector(f, h ? h.t : 45); d = q.sub(from).normalize(); }
    e.vx = d.x * sp; e.vy = d.y * sp + up; e.vz = d.z * sp; e.wr = 7 * this.fwd(e); e.wy = R(-1.5, 1.5); e.t = 0; e.hit.clear(); e.shot = true; e.alarm = 6; this.follow(); this.snd.play('heavy'); this.fx.dust(V(this.pl.p.x, this.pl.p.y - 0.9, this.pl.p.z), 10, 5); c.shake(0.6); if (Math.random() < 0.7) c.bark('Kite', 'throw'); this.thrown++;
  }
  crash(e, v, soft) {
    if (v < 5) return; const k = Math.min(1, v / 26), at = this.mid(e); this.snd.play('crash', 0.3 + k * 0.7); this.fx.burst(at, 20 + 40 * k, 5 + 9 * k, { c: 0xd8ecf0, k: 2, life: 0.7, size: 0.08, grav: 16 }); this.fx.burst(at, 14 * k, 9, { c: 0xffb060, k: 4, life: 0.4, size: 0.1, grav: 12 }); this.fx.dust(V(e.x, e.y, e.z), 10 * k, 5); const d = at.distanceTo(this.pl.p); if (d < 40) this.combat.shake(k * (1 - d / 40));
    const h = Math.hypot(e.vx, e.vz) || 1; this.wreck(e, soft ? 12 : e.shot && v > 15 ? 100 : Math.max(0, v - 7) * 4.5, h > 2 ? at.clone().add(V(e.vx / h * 2, 0, e.vz / h * 2)) : null, 1 + Math.min(4, v / 7 | 0));
  }
  strike(e) {
    const c = this.combat, sp = Math.hypot(e.vx, e.vy, e.vz); if (sp < 0.6) return; const at = this.mid(e);
    if (sp > 6) for (const q of [...c.list, ...(c.boss ? c.boss.nodes : [])]) { if (!q.alive || e.hit.has(q) || (q.node && !q.open)) continue; if (q.chest.distanceTo(at) > (q.node ? 4 : 2.7)) continue; e.hit.add(q); if (q.node) q.hurt(); else q.hurt(70 + sp * 3, at, { heavy: true, launch: 8, push: 14 }); c.combo++; c.comboT = 3.2; c.score(30, 'Car crash'); this.crash(e, sp, true); e.vx *= 0.55; e.vz *= 0.55; }
    for (const o of [...this.cars.values(), ...this.loose]) {
      if (o === e || o.guest || o === this.held || e.hit.has(o.id) || Math.abs(o.y - e.y) > 1.9) continue; const x = o.x - e.x, z = o.z - e.z, d = Math.hypot(x, z), far = HEAVY(o.ty) ? 4.6 : 3.3; if (d > far || !this.touch(e, o)) continue;
      const rx = e.vx - (o.vx ?? o.dx * o.v), rz = e.vz - (o.vz ?? o.dz * o.v), v = Math.hypot(rx, rz, e.vy), into = (rx * x + rz * z) / (d + 0.01); if (into < 0.2) continue; // already moving apart
      if (v < 5.5 || into < 1.5) { e.vx -= x / d * into * 0.8; e.vz -= z / d * into * 0.8; if (this.loose.includes(o)) { o.vx += x / d * into * 0.6; o.vz += z / d * into * 0.6; } if (v > 2.5) this.crash(e, 5, true); continue; }
      const l = this.take(o), f = HEAVY(l.ty) ? 0.15 : 0.55; e.hit.add(o.id); l.hit.add(e.id); l.vx += rx * f; l.vz += rz * f; l.vy = 3 * f + 1; l.wy = R(-2, 2) * f; l.t = 0; this.crash(e, v, true); this.wreck(l, 30, at, 3); e.vx *= 0.4; e.vz *= 0.4;
      if (v > 6) { this.combat.score(25, 'Pile-up'); l.fuse = l.burnt ? undefined : 0.14; this.explode(e); return; } break;
    }
  }
  // do two cars really overlap? each is taken as three discs along its length
  touch(a, b) { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const A = SPEC[a.ty][2] * 0.66 * i, B = SPEC[b.ty][2] * 0.66 * j; if (Math.hypot(a.x + a.dx * A - b.x - b.dx * B, a.z + a.dz * A - b.z - b.dz * B) < SPEC[a.ty][0] + SPEC[b.ty][0] + 0.15) return true; } return false; }
  body(e, dt) {
    const S = SPEC[e.ty], h = S[6] || S[3]; e.t += dt; e.alarm -= dt;
    if (e.fuse !== undefined && (e.fuse -= dt) < 0) { this.explode(e); return; }
    if ((e.hp < 45 || e.burnt && e.t < 11) && (e.fum = (e.fum || 0) - dt) < 0) { const l = SPEC[e.ty][2] * (e.burnt ? R(-0.5, 0.6) : 0.7), hot = e.burnt ? e.t < 7 : e.hp < 20; e.fum = hot ? 0.07 : 0.15; this.blast.fume(V(e.x + e.dx * l, e.y + 1, e.z + e.dz * l), hot); }
    if (e === this.held) { this.carryCar(e, dt); return; } if (e.pitch) e.pitch *= Math.exp(-dt * 5);
    const n = Math.max(1, Math.ceil(Math.hypot(e.vx, e.vy, e.vz) * dt / 0.6)), q = dt / n; e.fl = this.city.topAt(e.x, e.z, e.y + 0.9) + (e.burnt ? 0 : this.lift(e.x, e.z));
    for (let i = 0; i < n; i++) {
      e.vy -= 22 * q; e.x += e.vx * q; e.y += e.vy * q; e.z += e.vz * q;
      for (const b of this.city.near(e.x, e.z, 1.5, this.near)) { const ox = Math.min(e.x + 1.4 - b.x0, b.x1 - e.x + 1.4), oz = Math.min(e.z + 1.4 - b.z0, b.z1 - e.z + 1.4); if (ox <= 0 || oz <= 0 || b.y1 < e.y + 0.7 || b.y0 > e.y + h) continue; if (ox < oz) { const s = e.x > (b.x0 + b.x1) / 2 ? 1 : -1; e.x += s * ox; if (e.vx * s < 0) { this.crash(e, Math.abs(e.vx)); e.vx *= -0.3; e.vz *= 0.7; } } else { const s = e.z > (b.z0 + b.z1) / 2 ? 1 : -1; e.z += s * oz; if (e.vz * s < 0) { this.crash(e, Math.abs(e.vz)); e.vz *= -0.3; e.vx *= 0.7; } } e.wr *= 0.6; }
      const fl = this.city.topAt(e.x, e.z, e.y + 0.9) + (e.burnt ? 0 : this.lift(e.x, e.z)); if (e.y < fl) { e.y = fl; if (e.vy < -4) this.crash(e, -e.vy); e.vy = e.vy < -3 ? e.vy * -0.28 : 0; }
      e.fl = fl; this.strike(e);
    }
    const down = e.y < e.fl + 0.05; e.yaw += e.wy * dt; e.roll += e.wr * dt; e.dx = Math.sin(e.yaw); e.dz = Math.cos(e.yaw);
    if (down) { const k = Math.exp(-dt * 1.9); e.vx *= k; e.vz *= k; const s = Math.hypot(e.vx, e.vz), f = Math.min(s, 3 * dt); if (s) { e.vx -= e.vx / s * f; e.vz -= e.vz / s * f; } e.wy *= Math.exp(-dt * 2.4); const to = Math.round(e.roll / Math.PI) * Math.PI; e.wr += (to - e.roll) * 60 * dt; e.wr *= Math.exp(-dt * 7); if (s > 7 && Math.random() < 0.5) this.fx.add(e.x + R(-1, 1), e.y + 0.1, e.z + R(-1, 1), R(-2, 2), R(1, 4), R(-2, 2), { c: 0xffc070, k: 4, life: 0.35, size: 0.07, grav: 10 }); }
    const d = Math.hypot(e.x - this.pl.p.x, e.z - this.pl.p.z); if (e.alarm > 0 && d < 40 && (e.beep = (e.beep || 0) - dt) < 0) { e.beep = 0.55; this.snd.play('alarm', 1 - d / 45); }
    if (Math.abs(e.x) > EXT.x + 20 || Math.abs(e.z) > EXT.z + 20 || e.y < -4) { this.snd.play('splash'); this.give(e); } else if (e.t > 14 && d > 75 || e.burnt && e.t > 28 && (d > 45 || (e.x - this.cam.position.x) * this.combat.aim.x + (e.z - this.cam.position.z) * this.combat.aim.z < -4)) this.give(e);
  }
  update(dt, act, play) {
    this.sync(dt); this.carry(); for (const e of [...this.loose]) this.body(e, dt); this.life.ob = [this.pl.p.y - HALF < 1.3 && !this.riding ? [this.pl.p.x, this.pl.p.z] : [], ...this.loose.filter(e => e.y < 2 && e !== this.held).map(e => [e.x, e.z])].flat(); this.hint = '';
    if (this.held && !this.loose.includes(this.held)) this.drop(); if (!play) { if (this.held) this.drop(); return; } this.runOver(dt); this.honk(dt); const p = this.pl, c = this.combat;
    this.pt -= dt; this.cool -= dt; const w = this.blow; if (w) { if (!c.act?.clip) this.blow = null; else { const s = Math.min(dt, w.t) / w.T * w.step; p.p.x += w.dir.x * s; p.p.z += w.dir.z * s; if ((w.t -= dt) <= 0) { this.blow = null; this.land(w); } } }
    if (this.after > 0) { this.after -= dt; const a = c.act; if (a?.load === this.L) { this.L.feet = [0.36, -0.36]; if (p.hs > 1.5) c.act = null; } }
    if (this.held) {
      if (!c.act) { c.act = { load: this.L, pose: POSE.idle(0), t: 0, dur: 1e9, free: true, k: 20 }; this.carryPose(0); } this.hint = this.H.ph === 'hold' ? 'Throw the car: {link} or attack' : '';
      if ((this.hold -= dt) < 0 || c.downed || c.act.load !== this.L || p.zipT > 0 || ['swing', 'launch', 'wall', 'scripted'].includes(p.state)) { this.shrug(); return; }
      if (act.linkP || act.attackP) { this.queued = true; act.linkP = act.attackP = false; } act.shootP = false; return;
    }
    if (p.p.y > 14 && !this.loose.length || c.link || c.downed || !['ground', 'air', 'perch'].includes(p.state) || p.locked > 0) return;
    const e = this.aimed(); if (!e) return; const d = this.mid(e).distanceTo(p.p), foes = c.list.filter(q => q.alive && q.p.distanceTo(p.p) < 30), foe = foes.length && c.aimed(p.p, Math.min(0.5, e.a + 0.04), foes);
    if (this.thrown < 4 && !foes.length && d < 13) this.hint = HEAVY(e.ty) ? '' : d < 4.2 ? 'Punch the car: attack. Lift it: {link}' : 'Lift the car: {link}';
    if (act.linkP && !foe) { act.linkP = false; this.hook(e); } else if (act.attackP && d < 4.6 && !(c.act && !c.act.free) && !c.pick(5, V(Math.sin(act.yaw), 0, Math.cos(act.yaw)))) { act.attackP = false; if (this.cool <= 0) this.punch(e); }
  }
  ray(o, d, max) { // for the camera
    let best = max; for (const b of this.boxes) { if (b.car === this.riding) continue; let a = 0, z = best; for (const [q, v, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) { if (Math.abs(v) < 1e-6) { if (q < lo || q > hi) z = -1; continue; } const m = (lo - q) / v, n = (hi - q) / v; a = Math.max(a, Math.min(m, n)); z = Math.min(z, Math.max(m, n)); } if (a > 0.01 && a <= z) best = a; } return best;
  }
}
