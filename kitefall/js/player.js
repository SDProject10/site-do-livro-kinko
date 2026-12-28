// Kite's movement: swinging, zips, point launches, wall running, parkour.
import * as THREE from '../vendor/three.module.min.js';
import { EXT } from './citydata.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const HALF = 0.95, RAD = 0.42;

export const TUNE = {
  gUp: 21, gDown: 27, gSwing: 25, gDive: 46,
  jog: 7.5, sprint: 15, airAccel: 15, maxFall: 54, maxDive: 82, maxSpeed: 74,
  rope: 96, pump: 11, pumpCap: 47, steer: 2.1,
};

export class Player {
  constructor(city) {
    this.city = city;
    this.p = V(); this.v = V();
    this.state = 'air'; this.t = 0;          // time in state
    this.yaw = 0;                             // facing
    this.side = 1;                            // hand used for the next line
    this.anchor = V(); this.real = V(); this.L = 0;
    this.n = V(0, 0, 1);                      // wall normal
    this.wallBox = null;
    this.load = 0;                            // carrying something heavy
    this.pushT = 0;                           // how long Kite has pushed at a wall on foot
    this.zipCd = 0; this.zips = 0; this.holdT = 0; this.coyote = 0; this.regrab = 0;
    this.jumpBuf = 9; this.lift = 0;
    this.target = null; this.launchTo = null;
    this.trick = 0; this.trickKind = 0; this.trickScore = 0;
    this.events = []; this.near = []; this.pool = []; this.perchPool = [];
    this.safe = V(); this.hardLand = 0; this.locked = 0; this.boost = 1;
    this.extra = []; this.ride = null; // moving things to stand on
    this.dir = V(0, 0, 1); this.move = V(); this.hasInput = false;
    this.fallV = 0; this.airT = 0; this.dive = false;
  }
  emit(type, data = {}) { this.events.push({ type, ...data }); }
  set(state) { if (this.state !== state) { this.prev = this.state; this.state = state; this.t = 0; } }
  get speed() { return this.v.length(); }
  get hs() { return Math.hypot(this.v.x, this.v.z); }
  spawn(x, y, z, yaw = 0) {
    this.p.set(x, y + HALF, z); this.v.set(0, 0, 0); this.yaw = yaw; this.dir.set(Math.sin(yaw), 0, Math.cos(yaw)); this.state = 'ground'; this.t = 0; this.safe.copy(this.p);
  }

  update(dt, inp) {
    const T = TUNE;
    this.t += dt; this.zipCd -= dt; this.regrab -= dt; this.jumpBuf += dt; this.hardLand -= dt; this.lift -= dt;
    if (inp.jumpP) this.jumpBuf = 0;
    // camera-relative wish direction
    const s = Math.sin(inp.yaw), c = Math.cos(inp.yaw);
    this.move.set(s * inp.my - c * inp.mx, 0, c * inp.my + s * inp.mx);
    const ml = this.move.length(); this.hasInput = ml > 0.15;
    if (ml > 1) this.move.divideScalar(ml);
    if (this.hasInput) this.dir.copy(this.move).normalize();
    else if (this.hs > 4 && this.state !== 'wall') this.dir.set(this.v.x, 0, this.v.z).normalize();
    this.dive = false;
    if (this.locked > 0) { this.locked -= dt; inp = NONE; this.move.set(0, 0, 0); }

    this['s_' + this.state](dt, inp, T);

    if (!['ground', 'perch', 'wall', 'launch'].includes(this.state)) this.airT += dt; else this.airT = 0;
    if (this.state === 'air' || this.state === 'swing') this.tricks(dt, inp); else this.endTrick();

    // shoreline: the harbour patrol sends you back
    if (Math.abs(this.p.x) > EXT.x + 60 || Math.abs(this.p.z) > EXT.z + 60 || this.p.y < -6) {
      this.p.copy(this.safe); this.v.set(0, 0, 0); this.set('air'); this.emit('splash');
    }
    const a = Math.atan2(this.v.x, this.v.z);
    if (this.state === 'wall') this.yaw = Math.atan2(-this.n.x, -this.n.z);
    else if (this.state === 'ground' ? this.hs > 0.6 : this.hs > 2) this.yaw = turn(this.yaw, a, dt * (this.state === 'ground' ? 16 : 9));
  }

  /* ---------- states ---------- */
  s_ground(dt, inp, T) {
    const free = inp.swing ? T.sprint : T.jog * Math.max(0.35, this.move.length()), want = this.load ? Math.min(free, inp.swing ? 5.2 : 3.3) : free;
    const tx = this.hasInput ? this.move.x * want : 0, tz = this.hasInput ? this.move.z * want : 0;
    const k = 1 - Math.exp(-dt * (this.hasInput ? 9 : 11) * (this.hardLand > 0 ? 0.35 : 1));
    this.v.x += (tx - this.v.x) * k; this.v.z += (tz - this.v.z) * k; this.v.y = -2;
    this.zips = 0;
    if (this.jumpBuf < 0.13) { this.jump(inp); return; }
    if (inp.launchP && this.tryLaunch()) return;
    const speedIn = this.hs;
    const c = this.moveCollide(dt);
    if (c.wall) {
      const b = c.box;
      if (b.y1 - (this.p.y - HALF) < 1.5 && speedIn > 2) { this.v.y = 7.5; this.p.y += 0.05; this.v.x = c.vx * 0.9; this.v.z = c.vz * 0.9; this.set('air'); this.emit('vault'); return; }
      // Keep pushing at a building and Kite climbs it, no button needed. The short wait lets you brush past a
      // wall, longer in a fight; cars are only climbed with the swing button.
      if (this.hasInput && !this.load && this.move.dot(this.n) < -0.45) {
        this.pushT += dt;
        if (inp.swing || !b.car && this.pushT > (this.guard ? 0.45 : 0.12)) { this.wall(b, 15); return; }
      } else this.pushT = 0;
    } else this.pushT = 0;
    if (c.ground) { this.coyote = 0; if (this.p.y > 0) this.safe.copy(this.p); }
    else if ((this.coyote += dt) > 0.09) { this.set('air'); if (this.v.y < 0) this.v.y = 0; }
  }
  jump(inp) {
    this.jumpBuf = 9;
    const sp = inp.swing && this.hs > 8;
    this.v.y = sp ? 13 : 11.5; this.lift = 0.3;
    if (sp) { this.v.x *= 1.12; this.v.z *= 1.12; }
    this.p.y += 0.05; this.regrab = 0.16; this.set('air'); this.emit('jump');
  }

  s_air(dt, inp, T) {
    const v = this.v;
    this.dive = inp.dive;
    let g = v.y > 0 ? T.gUp : T.gDown;
    if (this.lift > 0 && inp.jump && v.y > 0) g *= 0.25;
    if (this.zipT > 0) { this.zipT -= dt; g *= 0.18; }
    if (this.dive) g = T.gDive;
    v.y -= g * dt;
    const mf = this.dive ? T.maxDive : T.maxFall;
    if (v.y < -mf) v.y += (-mf - v.y) * Math.min(1, dt * 4);
    this.steer(dt, this.dive ? 1.2 : 1.9, T.airAccel, this.dive ? 20 : 17);
    this.drag(dt);
    if (inp.launchP && this.tryLaunch()) return;
    if (inp.jumpP && this.airT > 0.12) this.zip();
    // hold to swing: grabs on press, and again near the top of the next arc
    if (inp.swing && this.regrab <= 0 && (inp.swingP || v.y < 6) && this.attach()) return;
    this.fallV = -v.y;
    const c = this.moveCollide(dt);
    if (c.ground) return this.land(inp);
    if (c.wall) this.onWallHit(c, inp);
  }
  onWallHit(c, inp) {
    const into = -(c.vx * this.n.x + c.vz * this.n.z);
    const feet = this.p.y - HALF;
    if (c.box.y1 - feet < 1.7) { // clip a ledge: pop over it
      this.v.y = Math.max(this.v.y, 7); this.v.x = c.vx * 0.85; this.v.z = c.vz * 0.85; this.emit('vault'); return;
    }
    if (inp.dive || this.load) return;
    const push = this.hasInput && !c.box.car && this.move.dot(this.n) < -0.45;
    if (into > 1 || inp.swing || push) this.wall(c.box, Math.max(inp.swing || push ? 12 : 0, into * 0.55 + Math.max(0, this.v.y) * 0.7));
  }
  land(inp) {
    const f = this.fallV;
    this.set('ground'); this.coyote = 0; this.v.y = 0;
    this.emit('land', { f });
    if (f > 24) { this.hardLand = inp.swing || this.hasInput ? 0.12 : 0.42; this.emit('roll', { roll: this.hs > 5 }); }
  }

  steer(dt, rate, accel, cap) {
    if (!this.hasInput) return;
    const v = this.v, hs = this.hs;
    if (hs > 3) {
      const a = Math.atan2(v.x, v.z), b = Math.atan2(this.move.x, this.move.z);
      const d = angle(b - a);
      if (Math.abs(d) < 2.35) { const na = a + clamp(d, -rate * dt, rate * dt); v.x = Math.sin(na) * hs; v.z = Math.cos(na) * hs; }
      else { const k = Math.exp(-dt * 1.8); v.x *= k; v.z *= k; }
    }
    if (v.x * this.move.x + v.z * this.move.z < cap) { v.x += this.move.x * accel * dt; v.z += this.move.z * accel * dt; }
  }
  drag(dt) {
    const s = this.speed, m = TUNE.maxSpeed * this.boost;
    if (s > 34) this.v.multiplyScalar(1 - Math.min(0.2, (s - 34) * 0.0042 * dt));
    if (s > m && !this.dive) this.v.multiplyScalar(1 - Math.min(0.5, dt * 1.2));
  }

  /* ---------- swinging ---------- */
  findAnchor() {
    const p = this.p, d = this.dir, sp = this.hs;
    const rx = -d.z, rz = d.x;      // right of travel
    const ahead = 13 + clamp(sp, 0, 50) * 0.42, up = 27 + clamp(sp, 0, 45) * 0.2 + (p.y < 14 ? 5 : 0);
    let best = null, list = [];
    for (const b of this.city.near(p.x, p.z, TUNE.rope, this.pool)) {
      if (b.y1 < p.y + 5 || b.prop) continue;
      for (const s of [this.side, -this.side]) {
        const ix = p.x + d.x * ahead + rx * s * 10, iy = p.y + up, iz = p.z + d.z * ahead + rz * s * 10;
        let x = clamp(ix, b.x0, b.x1), y = clamp(iy, Math.max(b.y0, p.y + 4.5), b.y1 - 0.2), z = clamp(iz, b.z0, b.z1);
        if (y > b.y1) continue;
        if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) { // ideal point is inside: use the face nearest the player
          const f = [[Math.abs(p.x - b.x0), 0], [Math.abs(p.x - b.x1), 1], [Math.abs(p.z - b.z0), 2], [Math.abs(p.z - b.z1), 3]].sort((a, c) => a[0] - c[0])[0][1];
          if (f === 0) x = b.x0; else if (f === 1) x = b.x1; else if (f === 2) z = b.z0; else z = b.z1;
        }
        const dx = x - p.x, dy = y - p.y, dz = z - p.z, D = Math.hypot(dx, dy, dz);
        if (D > TUNE.rope || D < 8) continue;
        const fwd = dx * d.x + dz * d.z;
        const score = Math.hypot(x - ix, y - iy, z - iz) + (fwd < 2 ? 25 - fwd : 0) + (s === this.side ? 0 : 5) + Math.max(0, 14 - dy) * 1.5;
        list.push({ x, y, z, score, s, D });
      }
    }
    list.sort((a, b) => a.score - b.score);
    for (let i = 0; i < Math.min(9, list.length); i++) { const q = list[i]; if (this.city.clear(p, q, 0.8)) { best = q; break; } }
    return best;
  }
  attach() {
    const q = this.findAnchor();
    if (!q) { this.regrab = 0.12; return false; }
    const p = this.p, d = this.dir;
    this.real.set(q.x, q.y, q.z);
    // The line is drawn to the wall, but the pendulum pivots nearly straight ahead: long, readable arcs.
    const rel = this.real.clone().sub(p);
    const fwd = clamp(rel.x * d.x + rel.z * d.z, 7, 40);
    const lat = rel.x * -d.z + rel.z * d.x;
    this.anchor.set(p.x + d.x * fwd - d.z * lat * 0.22, q.y, p.z + d.z * fwd + d.x * lat * 0.22);
    this.L = this.anchor.distanceTo(p);
    this.hand = q.s; this.side = -q.s; this.zips = 0; this.zipT = 0;
    this.lowest = 1e9; this.set('swing');
    this.emit('attach', { hand: q.s, at: this.real.clone() });
    return true;
  }
  s_swing(dt, inp, T) {
    const p = this.p, v = this.v, A = this.anchor;
    v.y -= T.gSwing * dt;
    // keep the bottom of the arc above the street
    const feet = this.city.floor(p.x, p.z) + 3.4;
    const Lmax = Math.max(6, A.y - feet);
    if (this.L > Lmax) this.L = Math.max(Lmax, this.L - dt * (10 + Math.abs(v.y) * 0.9));
    // steer: turn the velocity, and drag the pivot into the new plane
    this.steer(dt, T.steer, 0, 0);
    const hs = this.hs;
    if (hs > 2) {
      const rx = -v.z / hs, rz = v.x / hs;
      const lat = (A.x - p.x) * rx + (A.z - p.z) * rz, k = Math.min(1, dt * 3.2);
      A.x -= rx * lat * k; A.z -= rz * lat * k;
    }
    // pump: a push along the arc on the way down and through the bottom
    const r = A.clone().sub(p), D = r.length(); r.divideScalar(D);
    const tan = this.dir.clone().addScaledVector(r, -this.dir.dot(r)).normalize();
    const sp = this.speed;
    if (sp < T.pumpCap * this.boost) v.addScaledVector(tan, T.pump * dt * (v.y < 2 ? 1.5 : 0.5) * (this.hasInput ? 1 : 0.6));
    // rope constraint
    const nd = p.clone().addScaledVector(v, dt).sub(A), nl = nd.length();
    if (nl > this.L) {
      const out = v.dot(r); const before = v.length();
      if (out < 0) { v.addScaledVector(r, -out); const l = v.length(); if (l > 1) v.multiplyScalar(Math.min(1.25, (l * 0.12 + before * 0.88) / l)); }
      v.addScaledVector(r, Math.min(26, ((nl - this.L) / dt) * 0.35));
    }
    this.drag(dt);
    const ahead = (p.x - A.x) * this.dir.x + (p.z - A.z) * this.dir.z;
    const ang = Math.atan2(ahead, A.y - p.y);  // 0 at the bottom, + on the way up
    this.ang = ang;
    if (inp.launchP && this.tryLaunch()) return;
    if (inp.jumpP) { this.release(true); this.jumpBuf = 9; return; }
    if (!inp.swing) { this.release(false); return; }
    if ((ang > 1.02 && v.y > 0) || (this.t > 0.5 && ang > 0.3 && v.y < 0) || this.t > 5 || p.y > A.y - 2) { this.release(false, true); return; }
    if (!this.dirCheck || (this.dirCheck -= dt) < 0) this.dirCheck = 0.2;
    const c = this.moveCollide(dt);
    if (c.ground) { this.fallV = 0; this.emit('release', {}); this.set('ground'); this.coyote = 0; return; }
    if (c.wall) { this.emit('release', {}); this.set('air'); this.onWallHit(c, inp); }
  }
  release(jump, auto) {
    const v = this.v, a = this.ang ?? 0;
    const perfect = a > 0.42 && a < 0.98 && v.y > 4;
    const d = this.dir.clone(); const hs = this.hs; if (hs > 3) d.set(v.x / hs, 0, v.z / hs);
    if (jump) { v.y = Math.max(v.y, 0) + (perfect ? 11.5 : 8.5); v.addScaledVector(d, perfect ? 7 : 4); }
    else if (perfect && !auto) { v.y += 4.5; v.addScaledVector(d, 4.5); }
    else if (auto) { v.y += 1.5; }
    this.regrab = auto ? 0.28 : 0.06; this.zipCd = Math.min(this.zipCd, 0.1); this.lift = 0;
    this.set('air'); this.emit('release', { jump, perfect: perfect && !auto });
  }

  zip() {
    if (this.zipCd > 0) return false;
    this.jumpBuf = 9;
    const d = this.hasInput ? this.dir.clone() : V(this.v.x, 0, this.v.z).lengthSq() > 9 ? V(this.v.x, 0, this.v.z).normalize() : this.dir.clone();
    const s = Math.max(36, Math.min(this.hs + 5, 56));
    this.v.set(d.x * s, Math.max(this.v.y * 0.25, 5.5 - this.zips * 1.8), d.z * s);
    this.zips++; this.zipCd = 0.62; this.zipT = 0.3; this.zipAt = 0; this.set('air'); this.t = 0;
    const pts = [-1, 1].map(k => {
      const x = d.x - d.z * k * 0.28, z = d.z + d.x * k * 0.28, l = Math.hypot(x, z, 0.12);
      const h = this.city.ray(this.p.x, this.p.y, this.p.z, x / l, 0.12 / l, z / l, 70), t = h ? h.t : 55;
      return V(this.p.x + (x / l) * t, this.p.y + (0.12 / l) * t, this.p.z + (z / l) * t);
    });
    this.emit('zip', { pts });
    return true;
  }

  /* ---------- point launch ---------- */
  findTarget(cam, fwd) { // called by the camera each frame
    let best = null, bs = 1e9;
    const l = [];
    for (const q of this.city.perchesNear(this.p.x, this.p.z, 88, this.perchPool)) {
      const dx = q.x - cam.x, dy = q.y - cam.y, dz = q.z - cam.z, D = Math.hypot(dx, dy, dz);
      const a = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / D;
      if (a < 0.86) continue;
      const pd = Math.hypot(q.x - this.p.x, q.y - this.p.y, q.z - this.p.z);
      if (pd < 9 || pd > 88) continue;
      l.push({ q, s: Math.acos(Math.min(1, a)) * 90 + pd * 0.16 + (q === this.target ? -4 : 0) });
    }
    l.sort((a, b) => a.s - b.s);
    for (let i = 0; i < Math.min(7, l.length); i++) {
      const q = l[i].q, e = { x: q.x, y: q.y + 0.9, z: q.z };
      if (l[i].s < bs && this.city.clear(this.p, e, 1)) { best = q; bs = l[i].s; }
    }
    this.target = best; return best;
  }
  tryLaunch(q = this.target) {
    if (!q) return false;
    this.launchTo = V(q.x, q.y + HALF, q.z); this.from = this.p.clone();
    this.launchSp = Math.max(30, this.speed); this.set('launch'); this.zips = 0;
    this.emit('pull', { at: V(q.x, q.y, q.z) });
    return true;
  }
  s_launch(dt, inp) {
    const d = this.launchTo.clone().sub(this.p), D = d.length();
    this.launchSp = Math.min(62, this.launchSp + 90 * dt);
    const step = this.launchSp * dt;
    d.divideScalar(D || 1);
    this.v.copy(d).multiplyScalar(this.launchSp);
    if (D <= step + 0.4 || this.t > 3.5) {
      this.p.copy(this.launchTo); this.arrive = d.clone();
      if (this.jumpBuf < 0.34) return this.launchOff(true);
      this.set('perch'); this.v.set(0, 0, 0); this.emit('perch'); return;
    }
    this.p.addScaledVector(d, step);
  }
  launchOff(perfect) {
    const d = this.hasInput ? this.dir.clone() : V(this.arrive?.x ?? this.dir.x, 0, this.arrive?.z ?? this.dir.z).normalize();
    this.jumpBuf = 9; const s = perfect ? 37 : 20;
    this.v.set(d.x * s, perfect ? 17 : 13, d.z * s); this.p.y += 0.1; this.regrab = 0.12; this.zipCd = 0.1;
    this.set('air'); this.emit('launch', { perfect });
  }
  s_perch(dt, inp) {
    this.v.set(0, 0, 0); this.safe.copy(this.p);
    if (this.jumpBuf < 0.2) return this.launchOff(this.t < 0.2);
    if (inp.launchP && this.tryLaunch()) return;
    if (this.hasInput && this.t > 0.16) { this.set('ground'); this.coyote = 0; }
  }

  /* ---------- walls ---------- */
  wall(box, sp) { this.wallBox = box; this.wallSp = clamp(sp, 0, 30); this.pushT = 0; this.set('wall'); this.zips = 0; this.v.set(0, 0, 0); this.emit('wall'); }
  s_wall(dt, inp) {
    const n = this.n, b = this.wallBox, p = this.p;
    const into = -(this.move.x * n.x + this.move.z * n.z);
    const tx = n.z, tz = -n.x, lat = this.move.x * tx + this.move.z * tz;
    const run = this.hasInput, fling = run && inp.swing; // the button only adds the big leap off the top
    this.wallSp += ((run ? 17 : 0) - this.wallSp) * Math.min(1, dt * (run ? 1.6 : 6));
    const s = this.hasInput ? this.wallSp : 0;
    const k = 1 - Math.exp(-dt * 12), vy = (Math.abs(into) > 0.2 ? into : 0) * s + (run && Math.abs(lat) > 0.7 ? 1.5 : 0);
    this.v.x += (tx * lat * s - this.v.x) * k; this.v.z += (tz * lat * s - this.v.z) * k; this.v.y += (vy - this.v.y) * k;
    if (this.jumpBuf < 0.13) {
      this.jumpBuf = 9;
      const along = this.v.clone();
      this.v.set(n.x * 13 + along.x, 11 + Math.max(0, along.y) * 0.4, n.z * 13 + along.z);
      this.p.addScaledVector(n, 0.2); this.dir.set(this.v.x, 0, this.v.z).normalize(); this.regrab = 0.2; this.zipCd = 0.15; this.set('air'); this.emit('walljump'); return;
    }
    if (inp.dive) { this.p.addScaledVector(n, 0.15); this.v.set(n.x * 3, -4, n.z * 3); this.regrab = 0.3; this.set('air'); return; }
    if (inp.launchP && this.tryLaunch()) return;
    p.addScaledVector(this.v, dt);
    if (n.x) p.x = n.x > 0 ? b.x1 + RAD : b.x0 - RAD; else p.z = n.z > 0 ? b.z1 + RAD : b.z0 - RAD;
    if (p.y > b.y1 - 0.1) { // over the top with whatever speed you brought
      const up = fling ? 11 + this.wallSp * 0.35 : 6.5, f = fling ? 8 + this.wallSp * 0.3 : 4.5;
      this.v.set(-n.x * f, up, -n.z * f); this.p.y = b.y1 + HALF * 0.6; this.regrab = 0.25; this.set('air'); this.emit('vault'); return;
    }
    const off = n.x ? p.z < b.z0 - 0.1 || p.z > b.z1 + 0.1 : p.x < b.x0 - 0.1 || p.x > b.x1 + 0.1;
    if (off) { this.v.addScaledVector(n, -2); if (run) this.v.multiplyScalar(1.15); this.v.y = Math.max(this.v.y, 4); this.regrab = 0.05; this.set('air'); return; }
    if (p.y < b.y0 - 0.2) { this.set('air'); return; }
    if (p.y - HALF < this.city.floor(p.x, p.z) + 0.02) { p.y = this.city.floor(p.x, p.z) + HALF; if (!run || into < -0.3) { this.p.addScaledVector(n, 0.1); this.set('ground'); } }
  }

  tricks(dt, inp) {
    if (inp.trick && this.state === 'air') {
      if (this.trick <= 0) { this.trickKind = (Math.random() * 4) | 0; this.emit('trick'); }
      this.trick += dt; this.trickScore += dt * 40 * (1 + this.speed / 40);
    } else this.endTrick();
  }
  endTrick() { if (this.trick > 0.3 && this.state !== 'ground') this.emit('trickEnd', { score: Math.round(this.trickScore) }); this.trick = 0; this.trickScore = 0; }
  s_scripted() {}  // combat moves the hero directly

  /* ---------- collision ---------- */
  moveCollide(dt) {
    const p = this.p, v = this.v, res = this.res || (this.res = {});
    res.ground = res.wall = false; res.box = null; res.vx = v.x; res.vz = v.z;
    const dist = v.length() * dt, n = Math.max(1, Math.ceil(dist / 0.38)), h = dt / n;
    const near = this.city.near(p.x, p.z, dist + 2, this.near); this.ride = null; for (const b of this.extra) if (b.x1 > p.x - dist - 2 && b.x0 < p.x + dist + 2 && b.z1 > p.z - dist - 2 && b.z0 < p.z + dist + 2) near.push(b);
    for (let i = 0; i < n; i++) {
      p.addScaledVector(v, h);
      for (const b of near) {
        const ox = Math.min(p.x + RAD - b.x0, b.x1 - p.x + RAD); if (ox <= 0) continue;
        const oz = Math.min(p.z + RAD - b.z0, b.z1 - p.z + RAD); if (oz <= 0) continue;
        const up = b.y1 - (p.y - HALF), dn = p.y + HALF - b.y0; if (up <= 0 || dn <= 0) continue;
        if (up < Math.min(ox, oz) + 0.12 && v.y <= 0.5 || up < 0.35 && v.y <= 0.5) { p.y = b.y1 + HALF; if (v.y < 0) v.y = 0; res.ground = true; if (b.car) this.ride = b.car; }
        else if (dn < Math.min(ox, oz)) { p.y = b.y0 - HALF; if (v.y > 0) v.y = 0; }
        else {
          if (ox < oz) { const s = p.x > (b.x0 + b.x1) / 2 ? 1 : -1; p.x += s * ox; this.n.set(s, 0, 0); if (v.x * s < 0) v.x = 0; }
          else { const s = p.z > (b.z0 + b.z1) / 2 ? 1 : -1; p.z += s * oz; this.n.set(0, 0, s); if (v.z * s < 0) v.z = 0; }
          res.wall = true; res.box = b;
        }
      }
      const out = Math.abs(p.x) > EXT.x + 22 || Math.abs(p.z) > EXT.z + 22;
      const f = out ? -50 : this.city.floor(p.x, p.z);
      if (p.y - HALF <= f + 0.001) { p.y = f + HALF; if (v.y < 0) v.y = 0; res.ground = true; }
    }
    return res;
  }
}
const NONE = { mx: 0, my: 0, yaw: 0 };
export const angle = a => Math.atan2(Math.sin(a), Math.cos(a));
export const turn = (a, b, k) => a + angle(b - a) * Math.min(1, k);
