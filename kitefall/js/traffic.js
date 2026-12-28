// Cars as things in the world: solid to stand on, able to knock you down, and light enough to kick, hook and throw.
import * as THREE from '../vendor/three.module.min.js';
import { EXT, G } from './citydata.js';
import { U } from './gfx.js';
import { POSE } from './rig.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a), HALF = 0.95;
// half width, back, front, body height, then the cabin: back, front, height
const SPEC = [[0.93, -2.38, 2.36, 1, -1.35, 0.7, 1.46], [0.96, -2.33, 2.36, 1.1, -2.25, 0.8, 1.78], [0.93, -2.2, 2.28, 0.98, -1.15, 0.55, 1.28], [1, -2.63, 2.68, 1, -2.6, 1.75, 2.2], [1.13, -4.01, 3.08, 1.2, -4, 1, 3], [1.27, -5.86, 6.11, 3.05]];
const HEAVY = ty => ty > 3, LIFT = 0.42, LIFTED = { ...POSE.star, uaL: [0, 0.2, 1.15], uaR: [0, -0.2, -1.15], thL: [-0.25, 0, 0.16], thR: [0.2, 0, -0.16], shL: [0.35, 0, 0], shR: [0.2, 0, 0], ftL: [0, 0, 0], ftR: [0, 0, 0] };

export class Traffic {
  constructor(o) { Object.assign(this, o); this.cars = new Map(); this.loose = []; this.boxes = []; this.guests = []; this.held = null; this.honkT = 0; this.near = []; this.hint = ''; this.life.loose = this.loose; this.pl.extra = this.boxes; this.thrown = 0; }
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
    const l = { id: e.id, ty: e.ty, liv: e.liv, x: e.x, y: e.y, z: e.z, yaw: Math.atan2(e.dx, e.dz), dx: e.dx, dz: e.dz, roll: 0, vx: e.dx * e.v, vy: 0, vz: e.dz * e.v, wy: 0, wr: 0, t: 0, alarm: 6, fl: 0, hit: new Set() }; this.loose.push(l);
    if (this.loose.length > 12) { const far = this.loose.filter(a => a !== l && a !== this.held).sort((a, b) => b.t - a.t)[0]; if (far) this.give(far); } return l;
  }
  give(e) { const i = this.loose.indexOf(e); if (i >= 0) this.loose.splice(i, 1); this.life.hide.delete(e.id); this.life.post('cars', { give: e.id }); }
  kick(e, dir) {
    const c = this.combat, p = this.pl, big = HEAVY(e.ty) && !c.storm.on, l = big ? null : this.take(e), k = c.storm.on ? 2.4 : 1, m = this.mid(e); p.yaw = Math.atan2(e.x - p.p.x, e.z - p.p.z); c.act = { clip: 'sidekick', pose: POSE.shoot(1), t: 0, hit: 0.14, dur: 0.42, free: true, k: 26 };
    this.snd.play('crash', big ? 0.4 : 0.8); c.shake(0.5); const at = V((p.p.x + e.x) / 2, p.p.y - 0.2, (p.p.z + e.z) / 2); this.fx.burst(at, 26, 8, { c: 0xffe2b0, k: 3, life: 0.35, size: 0.09, grav: 12 }); if (big) { c.pop('Too heavy to move'); return; }
    if (Math.random() < 0.6) c.bark('Kite', 'car'); l.vx += dir.x * 9 * k; l.vz += dir.z * 9 * k; l.vy = 2.4 * k; const x = p.p.x - m.x, z = p.p.z - m.z; l.wy = (z * dir.x - x * dir.z) * 0.35; l.wr = (k > 1 ? 4 : 0) * Math.sign(dir.x * l.dz - dir.z * l.dx || 1); l.t = 0;
  }
  hook(e) {
    const c = this.combat; this.pl.yaw = Math.atan2(e.x - this.pl.p.x, e.z - this.pl.p.z); if (HEAVY(e.ty) && !c.storm.on) { this.lines.fire(o => this.hero.hand(1, o), this.mid(e), { life: 0.5 }); this.snd.play('line'); c.pop('Too heavy to lift'); return; }
    const l = this.held = this.take(e); l.t = 0; l.alarm = 0; this.hold = 9; this.ropes = [1, -1].map(h => this.lines.fire(o => this.hero.hand(h, o), this.mid(l), { hold: true })); this.snd.play('line'); this.snd.play('crash', 0.3); c.act = { pose: POSE.shoot(1), t: 0, dur: 0.3, free: true, k: 26 };
  }
  drop() { this.ropes?.forEach(r => this.lines.drop(r)); this.ropes = null; const e = this.held; this.held = null; return e; }
  throw() {
    const e = this.drop(), c = this.combat, f = c.aim.clone(), from = V(e.x, e.y, e.z), sp = 40, t = [...c.list.filter(q => q.alive), ...(c.boss ? c.boss.nodes.filter(n => n.alive && n.open) : [])].map(q => ({ q, a: Math.acos(Math.max(-1, Math.min(1, q.chest.sub(this.cam.position).normalize().dot(f)))) })).filter(q => q.a < 0.3 && q.q.chest.distanceTo(from) < 60).sort((a, b) => a.a - b.a)[0];
    let d, up = 2.5; if (t) { d = t.q.chest.sub(from); const T = d.length() / sp; d.normalize(); up = 11 * T - 0.4 / Math.max(T, 0.1); } else { const h = this.city.ray(this.cam.position.x, this.cam.position.y, this.cam.position.z, f.x, f.y, f.z, 70), q = this.cam.position.clone().addScaledVector(f, h ? h.t : 45); d = q.sub(from).normalize(); }
    e.vx = d.x * sp; e.vy = d.y * sp + up; e.vz = d.z * sp; e.wr = 7; e.wy = R(-1.5, 1.5); e.t = 0; e.hit.clear(); e.shot = true; e.alarm = 6; this.pl.yaw = Math.atan2(d.x, d.z); c.act = { clip: 'cross', pose: POSE.shoot(1), t: 0, hit: 0.1, dur: 0.4, free: true, k: 30 }; this.snd.play('zip'); this.snd.play('heavy'); c.shake(0.5); if (Math.random() < 0.7) c.bark('Kite', 'throw'); this.thrown++;
  }
  crash(e, v) { if (v < 5) return; const k = Math.min(1, v / 26), at = this.mid(e); this.snd.play('crash', 0.3 + k * 0.7); this.fx.burst(at, 20 + 40 * k, 5 + 9 * k, { c: 0xd8ecf0, k: 2, life: 0.7, size: 0.08, grav: 16 }); this.fx.burst(at, 14 * k, 9, { c: 0xffb060, k: 4, life: 0.4, size: 0.1, grav: 12 }); this.fx.dust(V(e.x, e.y, e.z), 10 * k, 5); const d = at.distanceTo(this.pl.p); if (d < 40) this.combat.shake(k * (1 - d / 40)); }
  strike(e) {
    const c = this.combat, sp = Math.hypot(e.vx, e.vy, e.vz); if (sp < 6) return; const at = this.mid(e);
    for (const q of [...c.list, ...(c.boss ? c.boss.nodes : [])]) { if (!q.alive || e.hit.has(q) || (q.node && !q.open)) continue; if (q.chest.distanceTo(at) > (q.node ? 4 : 2.7)) continue; e.hit.add(q); if (q.node) q.hurt(); else q.hurt(70 + sp * 3, at, { heavy: true, launch: 8, push: 14 }); c.combo++; c.comboT = 3.2; c.score(30, 'Car crash'); this.crash(e, sp); e.vx *= 0.55; e.vz *= 0.55; }
    if (sp > 8) for (const o of [...this.cars.values()]) { if (o.guest || HEAVY(o.ty) || Math.hypot(o.x - e.x, o.z - e.z) > 3 || Math.abs(o.y - e.y) > 1.8) continue; const l = this.take(o); l.vx += e.vx * 0.55; l.vz += e.vz * 0.55; l.vy = 3; l.wy = R(-2, 2); e.vx *= 0.4; e.vz *= 0.4; this.crash(e, sp); break; }
  }
  body(e, dt) {
    const S = SPEC[e.ty], h = S[6] || S[3]; e.t += dt; e.alarm -= dt;
    if (e === this.held) { const p = this.pl.p, f = this.combat.aim, l = Math.hypot(f.x, f.z) || 1, to = V(p.x + (f.x / l) * 1.6, p.y + 2.5, p.z + (f.z / l) * 1.6), k = Math.min(1, dt * 7); e.x += (to.x - e.x) * k; e.y += (to.y - e.y) * k; e.z += (to.z - e.z) * k; const a = Math.atan2(f.x, f.z) + Math.PI / 2; e.yaw += Math.atan2(Math.sin(a - e.yaw), Math.cos(a - e.yaw)) * k; e.roll = Math.sin(e.t * 3) * 0.06; e.dx = Math.sin(e.yaw); e.dz = Math.cos(e.yaw); this.ropes?.forEach(r => r.u?.b.value.copy(this.mid(e))); return; }
    const n = Math.max(1, Math.ceil(Math.hypot(e.vx, e.vy, e.vz) * dt / 0.6)), q = dt / n; e.fl = this.city.topAt(e.x, e.z, e.y + 0.9) + this.lift(e.x, e.z);
    for (let i = 0; i < n; i++) {
      e.vy -= 22 * q; e.x += e.vx * q; e.y += e.vy * q; e.z += e.vz * q;
      for (const b of this.city.near(e.x, e.z, 1.5, this.near)) { const ox = Math.min(e.x + 1.4 - b.x0, b.x1 - e.x + 1.4), oz = Math.min(e.z + 1.4 - b.z0, b.z1 - e.z + 1.4); if (ox <= 0 || oz <= 0 || b.y1 < e.y + 0.7 || b.y0 > e.y + h) continue; if (ox < oz) { const s = e.x > (b.x0 + b.x1) / 2 ? 1 : -1; e.x += s * ox; if (e.vx * s < 0) { this.crash(e, Math.abs(e.vx)); e.vx *= -0.3; e.vz *= 0.7; } } else { const s = e.z > (b.z0 + b.z1) / 2 ? 1 : -1; e.z += s * oz; if (e.vz * s < 0) { this.crash(e, Math.abs(e.vz)); e.vz *= -0.3; e.vx *= 0.7; } } e.wr *= 0.6; }
      const fl = this.city.topAt(e.x, e.z, e.y + 0.9) + this.lift(e.x, e.z); if (e.y < fl) { e.y = fl; if (e.vy < -4) this.crash(e, -e.vy); e.vy = e.vy < -3 ? e.vy * -0.28 : 0; }
      e.fl = fl; this.strike(e);
    }
    const down = e.y < e.fl + 0.05; e.yaw += e.wy * dt; e.roll += e.wr * dt; e.dx = Math.sin(e.yaw); e.dz = Math.cos(e.yaw);
    if (down) { const k = Math.exp(-dt * 1.9); e.vx *= k; e.vz *= k; const s = Math.hypot(e.vx, e.vz), f = Math.min(s, 3 * dt); if (s) { e.vx -= e.vx / s * f; e.vz -= e.vz / s * f; } e.wy *= Math.exp(-dt * 2.4); const to = Math.round(e.roll / Math.PI) * Math.PI; e.wr += (to - e.roll) * 60 * dt; e.wr *= Math.exp(-dt * 7); if (s > 7 && Math.random() < 0.5) this.fx.add(e.x + R(-1, 1), e.y + 0.1, e.z + R(-1, 1), R(-2, 2), R(1, 4), R(-2, 2), { c: 0xffc070, k: 4, life: 0.35, size: 0.07, grav: 10 }); }
    const d = Math.hypot(e.x - this.pl.p.x, e.z - this.pl.p.z); if (e.alarm > 0 && d < 40 && (e.beep = (e.beep || 0) - dt) < 0) { e.beep = 0.55; this.snd.play('alarm', 1 - d / 45); }
    if (Math.abs(e.x) > EXT.x + 20 || Math.abs(e.z) > EXT.z + 20 || e.y < -4) { this.snd.play('splash'); this.give(e); } else if (e.t > 14 && d > 75) this.give(e);
  }
  update(dt, act, play) {
    this.sync(dt); this.carry(); for (const e of [...this.loose]) this.body(e, dt); this.life.ob = [this.pl.p.y - HALF < 1.3 && !this.riding ? [this.pl.p.x, this.pl.p.z] : [], ...this.loose.filter(e => e.y < 2 && e !== this.held).map(e => [e.x, e.z])].flat(); this.hint = '';
    if (this.held && !this.loose.includes(this.held)) this.drop(); if (!play) { if (this.held) this.drop(); return; } this.runOver(dt); this.honk(dt); const p = this.pl, c = this.combat;
    if (this.held) { if (!c.act) c.act = { pose: LIFTED, t: 0, dur: 0.2, free: true, k: 14 }; this.hint = 'Throw the car: {link} or attack'; if ((this.hold -= dt) < 0 || c.downed || ['swing', 'launch', 'wall'].includes(p.state)) { this.drop(); return; } if (act.linkP || act.attackP) { this.throw(); act.linkP = act.attackP = false; } return; }
    if (p.p.y > 14 && !this.loose.length || c.link || c.downed || !['ground', 'air', 'perch'].includes(p.state) || p.locked > 0) return;
    const e = this.aimed(); if (!e) return; const d = this.mid(e).distanceTo(p.p), foes = c.list.filter(q => q.alive && q.p.distanceTo(p.p) < 30), foe = foes.length && c.aimed(p.p, Math.min(0.5, e.a + 0.04), foes);
    if (this.thrown < 4 && !foes.length && d < 13) this.hint = HEAVY(e.ty) ? '' : d < 4.2 ? 'Kick the car: attack. Lift it: {link}' : 'Lift the car: {link}';
    if (act.linkP && !foe) { act.linkP = false; this.hook(e); } else if (act.attackP && d < 4.6 && !(c.act && !c.act.free) && !c.pick(5, V(Math.sin(act.yaw), 0, Math.cos(act.yaw)))) { act.attackP = false; const q = V(e.x - p.p.x, 0, e.z - p.p.z).normalize(); this.kick(e, q); }
  }
  ray(o, d, max) { // for the camera
    let best = max; for (const b of this.boxes) { if (b.car === this.riding) continue; let a = 0, z = best; for (const [q, v, lo, hi] of [[o.x, d.x, b.x0, b.x1], [o.y, d.y, b.y0, b.y1], [o.z, d.z, b.z0, b.z1]]) { if (Math.abs(v) < 1e-6) { if (q < lo || q > hi) z = -1; continue; } const m = (lo - q) / v, n = (hi - q) / v; a = Math.max(a, Math.min(m, n)); z = Math.min(z, Math.max(m, n)); } if (a > 0.01 && a <= z) best = a; } return best;
  }
}
