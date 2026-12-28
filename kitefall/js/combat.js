// Fighting: the Magpies, their guns, and the Gantry. Hero moves are lunges with real travel and hit-stop.
import { clip, gait, strike } from './moves.js';
import * as THREE from '../vendor/three.module.min.js';
import { Figure, POSE } from './rig.js';
import { std, merge, box, cyl } from './gfx.js';
import { G, EXT } from './citydata.js';
import { Storm } from './storm.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ang = a => Math.atan2(Math.sin(a), Math.cos(a)), R = (a, b) => a + Math.random() * (b - a);
const KIND = {
  thug: { hp: 135, dmg: 14, speed: 5, scale: 1, block: 0.26 },
  striker: { hp: 105, dmg: 12, speed: 7.2, scale: 0.97, evade: 0.24 },
  gunner: { hp: 100, dmg: 13, speed: 4, scale: 1, gun: true },
  bruiser: { hp: 420, dmg: 28, speed: 3.8, scale: 1.24, heavy: true, block: 0.3 },
  draft: { hp: 150, dmg: 13, speed: 6.4, scale: 1, body: 'blank', evade: 0.16, block: 0.12 },
  draftBig: { hp: 460, dmg: 26, speed: 4.2, scale: 1.28, body: 'blank', heavy: true, block: 0.2 },
  blank: { hp: 3000, dmg: 21, speed: 5, scale: 1.42, body: 'blank', heavy: true },
};
/* ---------- cable bindings: straps with steel studs ---------- */
let _cm, _sm;
function cords(scene, segs, loops = []) {
  _cm ||= std({ color: 0xf0c98a, roughness: 0.55 }, { emissive: 'totalEmissiveRadiance+=vec3(1.,.6,.22)*(.12+.5*uNight);' }); _sm ||= std({ color: 0x59636a, roughness: 0.35, metalness: 0.7 });
  const g = new THREE.Group(), up = V(0, 1, 0);
  for (const [a, b] of segs) {
    const d = b.clone().sub(a), L = d.length(), m = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, L, 6), _cm); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(up, d.divideScalar(L || 1)); m.castShadow = true; g.add(m);
    const s = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), _sm); s.position.copy(a); g.add(s);
  }
  for (const { p, r, tilt } of loops) { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.026, 6, 26).rotateX(Math.PI / 2 + tilt), _cm); m.position.copy(p); m.castShadow = true; g.add(m); }
  scene.add(g); return g;
}
// straps running over a body from one side of a surface to the other
function straps(scene, c, n, t, u, h) {
  const out = []; for (let i = 0; i < 6; i++) { const y = (i / 5 - 0.5) * h, k = i % 2 ? 0.28 : -0.28, f = c.clone().addScaledVector(n, 0.24).addScaledVector(u, y * 0.8); out.push([c.clone().addScaledVector(n, -0.24).addScaledVector(t, -0.72).addScaledVector(u, y + k), f.clone().addScaledVector(t, -0.14)], [c.clone().addScaledVector(n, -0.24).addScaledVector(t, 0.72).addScaledVector(u, y - k), f.clone().addScaledVector(t, 0.14)], [f.clone().addScaledVector(t, -0.14), f.clone().addScaledVector(t, 0.14)]); }
  return cords(scene, out);
}
const HELD = ['reel', 'pinned', 'tied'];

export class Enemy {
  constructor(g, kind, x, z, y) {
    this.g = g; this.kind = kind; this.k = KIND[kind]; this.hp = this.max = Math.round(this.k.hp * (g.tough || 1)); this.p = V(x, y, z); this.v = V(); this.yaw = R(0, 6); this.st = 'idle'; this.t = 0; this.alive = true; this.bind = 0; this.cd = R(0.6, 2.2); this.home = V(x, y, z); this.slot = R(0, 6.28); this.tt = R(0, 9); this.voice = this.k.body ? '' : this.k.heavy ? 'big' : 'mag' + (1 + ((Math.random() * 3) | 0));
    this.f = new Figure(g.scene, { body: this.k.body || kind, scale: this.k.scale });
    if (this.k.gun) { const m = new THREE.Mesh(gunG(), gunM()); this.f.gripR = 0.95; m.position.set(-0.08, -0.03, -0.01); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(0, -1, 0), V(0, 0, 1), V(-1, 0, 0))); m.castShadow = true; this.f.b.haR.add(m); }
    if (kind === 'striker') { const m = new THREE.Mesh(cyl(0.02, 0.024, 0.75, 0, 0, 0, 8).rotateX(Math.PI / 2), gunM()); this.f.gripR = 0.98; m.position.set(-0.082, -0.03, 0.22); m.castShadow = true; this.f.b.haR.add(m); }
  }
  get pos() { return this.p; } get chest() { return V(this.p.x, this.p.y + 1.25 * this.k.scale, this.p.z); }
  get h() { return 0.95 * this.k.scale; }
  set(s) { this.st = s; this.t = 0; }
  // some see a blow coming: light hits can be blocked from the front, quick ones step out of reach
  reads(m) { if (!this.alive || this.node || m.big || m.fin || m.rise || !['hunt', 'wind', 'block'].includes(this.st)) return false; if (this.k.evade && Math.random() < this.k.evade && this.g.city.topAt(this.p.x - Math.sin(this.yaw) * 3, this.p.z - Math.cos(this.yaw) * 3, this.p.y + 1) > this.p.y - 0.6) { this.v.x = -Math.sin(this.yaw) * 9; this.v.z = -Math.cos(this.yaw) * 9; this.v.y = 4.5; this.g.release(this); this.set('evade'); return true; } return false; }
  hurt(d, from, { launch = 0, push = 5, heavy = false } = {}) {
    if (!this.alive || this.st === 'reel') return;
    if (!heavy && !launch && this.k.block && (this.st === 'block' || this.st === 'hunt' && Math.random() < this.k.block) && Math.cos(Math.atan2(from.x - this.p.x, from.z - this.p.z) - this.yaw) > 0.3) { this.hp = Math.max(1, this.hp - d * 0.25); this.blk = this.st === 'block' ? this.blk + 1 : 1; this.v.x = -Math.sin(this.yaw) * 3; this.v.z = -Math.cos(this.yaw) * 3; this.g.fx.burst(this.chest, 10, 6, { c: 0xffffff, k: 2.5, life: 0.2, size: 0.08 }); this.g.snd.play('step', 3); if (this.blk > 2) { this.move = this.k.heavy ? 'lunge' : 'cross'; this.set('wind'); this.t = 0.2; this.g.warn(this, 0.3); } else { this.set('block'); this.g.bark(this.voice, 'block', this.p, 0.5); } return; } this.hp -= d; this.g.bark(this.voice, 'hurt', this.p, 0.16); this.f.u.flash.value = 0.28; const a = Math.atan2(this.p.x - from.x, this.p.z - from.z), w = this.k.heavy && !heavy && this.hp > 0 ? 0.25 : 1;
    this.v.x = Math.sin(a) * push * w; this.v.z = Math.cos(a) * push * w; this.yaw = a + Math.PI;
    if (this.hp <= 0) { this.v.x *= 1.5; this.v.z *= 1.5; this.v.y = Math.max(5, launch * 0.8); this.set('fly'); this.out(); } else if (launch && !this.k.heavy) { this.v.y = launch; this.set('fly'); } else if (w === 1) this.set('stag'); else if (this.st !== 'wind') this.set('stag');
    this.g.release(this);
  }
  out(caught) { if (!this.alive) return; this.alive = false; this.outT = 0; this.g.onDown(this, caught); }
  // reel towards an anchor: { p, n } for a surface, { post } for a pole, { e } for another Magpie
  reelTo(a) { this.anchor = a; this.f.u.wrap.value = Math.max(0.5, this.f.u.wrap.value); this.v.set(0, 0, 0); this.warned = this.did = false; this.set('reel'); this.g.release(this); }
  wall(r) { // nearest solid face
    let best = null; const c = this.chest; for (const b of this.g.city.near(c.x, c.z, r)) { if (b.y1 < this.p.y + 0.9 || b.y0 > c.y) continue; for (const [d, x, z, nx, nz] of [[b.x0 - c.x, b.x0, c.z, -1, 0], [c.x - b.x1, b.x1, c.z, 1, 0], [b.z0 - c.z, c.x, b.z0, 0, -1], [c.z - b.z1, c.x, b.z1, 0, 1]]) if (d > -0.2 && d < r && (!best || d < best.d) && x > b.x0 - 0.3 && x < b.x1 + 0.3 && z > b.z0 - 0.3 && z < b.z1 + 0.3) best = { d, p: V(x, Math.min(c.y, b.y1 - 0.1), z), n: V(nx, 0, nz) }; }
    return best;
  }
  held(dt) {
    const a = this.anchor, g = this.g, s = this.k.scale; this.k0 = POSE.wrapped; let lie = 0;
    if (this.st === 'reel') {
      const goal = a.e ? a.e.p.clone() : a.post ? V(a.post.x, a.post.y, a.post.z) : a.n.y > 0.5 ? a.p.clone() : V(a.p.x + a.n.x * 0.3 * s, a.p.y - 1.25 * s, a.p.z + a.n.z * 0.3 * s);
      const d = goal.sub(this.p), D = d.length(), step = (15 + this.t * 45) * dt, stop = a.e ? 0.95 : a.post ? 0.42 : 0.05;
      this.k0 = POSE.hitB; if (D > 0.01) this.yaw = Math.atan2(-d.x, -d.z) || this.yaw;
      if (D > stop + step && this.t < 2.5) this.p.addScaledVector(d, step / D); else { if (!a.e) this.p.addScaledVector(d, Math.max(0, D - stop) / (D || 1)); this.stick(); }
    }
    if (this.st === 'pinned' && a.n?.y > 0.5) lie = 1;
    const r = this.f.root; r.position.set(this.p.x, this.p.y + (lie ? 0.2 : 0.98 * s), this.p.z); r.rotation.set(0, this.yaw, 0); const pv = this.f.pivot.rotation; pv.x += ((lie ? -1.5 : 0) - pv.x) * Math.min(1, dt * 14);
    if (this.st !== 'reel') { const w = Math.sin(this.tt * 9) * Math.max(0, Math.sin(this.tt * 1.3)) * 0.09; this.k0 = { ...this.k0, chest: [w, w, 0], head: [0.1, Math.sin(this.tt * 2) * 0.35, w] }; }
    this.f.pose(this.k0, dt, 16);
  }
  stick() {
    const a = this.anchor, g = this.g, s = this.k.scale, c = this.chest; g.fx.burst(c, 24, 7, { c: 0xffd9a0, k: 3, life: 0.35, size: 0.1 }); g.snd.play('hit'); g.snd.play('line', 0.6); g.shake(0.35); this.bind = 100; this.f.u.wrap.value = 1;
    if (a.e) {
      const o = a.e; if (o.k.heavy && o.alive && o.bind < 40 && o.hp > o.max * 0.45) { o.bind += 40; o.hurt(38, this.p, { heavy: true, push: 3 }); }
      else if (o.st !== 'tied' && o.st !== 'pinned') { const m = this.p.clone().lerp(o.p, 0.5), x = Math.atan2(this.p.x - o.p.x, this.p.z - o.p.z); this.yaw = x; o.yaw = x + Math.PI; const y = Math.max(g.city.topAt(this.p.x, this.p.z, this.p.y + 1), g.city.topAt(o.p.x, o.p.z, o.p.y + 1)); for (const [e, k] of [[this, 1], [o, -1]]) { e.p.set(m.x + Math.sin(x) * 0.19 * k, y, m.z + Math.cos(x) * 0.19 * k); e.anchor = e === this ? a : { e: this }; e.f.u.wrap.value = 1; e.bind = 100; e.set('tied'); }
        this.ties = cords(g.scene, [], [0.62, 0.85, 1.08, 1.32].map((h, i) => ({ p: V(m.x, y + h * s, m.z), r: 0.36 * Math.max(s, o.k.scale), tilt: (i % 2 ? 1 : -1) * 0.12 }))); this.out(true); o.out(true); return; }
      this.p.y = g.city.topAt(this.p.x, this.p.z, this.p.y + 1); this.set('bound'); this.out(true); return;
    }
    if (a.post) { const h = g.pl.p; this.yaw = Math.atan2(h.x - a.post.x, h.z - a.post.z); this.p.set(a.post.x + Math.sin(this.yaw) * 0.26, a.post.y, a.post.z + Math.cos(this.yaw) * 0.26); this.ties = cords(g.scene, [], [0.6, 0.85, 1.1, 1.35].map((q, i) => ({ p: V(a.post.x + Math.sin(this.yaw) * 0.16, a.post.y + q * s, a.post.z + Math.cos(this.yaw) * 0.16), r: 0.29 * s, tilt: i % 2 ? 0.14 : -0.14 }))); }
    else if (a.n.y > 0.5) { const f = V(Math.sin(this.yaw), 0, Math.cos(this.yaw)); this.p.y = a.p.y; this.ties = straps(g.scene, V(this.p.x, this.p.y + 0.24, this.p.z), V(0, 1, 0), V(f.z, 0, -f.x), f, 1.3 * s); }
    else { this.yaw = Math.atan2(a.n.x, a.n.z); const fl = g.city.topAt(this.p.x + a.n.x * 0.4, this.p.z + a.n.z * 0.4, this.p.y + 1); if (this.p.y < fl) this.p.y = fl; this.ties = straps(g.scene, V(this.p.x, this.p.y + 1.05 * s, this.p.z), a.n, V(a.n.z, 0, -a.n.x), V(0, 1, 0), 1.25 * s); }
    this.set('pinned'); this.out(true);
  }
  dispose() { this.f.dispose(); this.ties?.traverse(m => m.geometry?.dispose()); this.ties?.removeFromParent(); }
  wrap(n) { if (!this.alive || this.st === 'reel') return; this.bind += this.k.heavy ? n * 0.4 : n; this.f.u.wrap.value = Math.min(1, this.bind / 100); if (this.bind >= 100) { const w = this.wall(5); if (w) this.reelTo(w); else { this.set('bound'); this.out(true); } } else { this.set('stag'); this.g.release(this); } }
  update(dt) {
    const g = this.g, h = g.pl.p, c = g.city; this.t += dt; this.tt += dt; this.f.u.flash.value = Math.max(0, this.f.u.flash.value - dt * 5); this.f.u.storm.value = this.st === 'shock' || this.st === 'yank' ? 0.9 : Math.max(0, this.f.u.storm.value - dt * 0.9); this.cd -= dt;
    const dx = h.x - this.p.x, dz = h.z - this.p.z, d = Math.hypot(dx, dz), dy = h.y - 0.95 - this.p.y, to = Math.atan2(dx, dz); let P = clip('guard', this.tt), k = 12, spin = 0, want = null, sp = 0;
    if (!this.alive) { this.outT += dt; if (this.outT > (this.ties || this.st === 'tied' ? 40 : 7)) this.gone = true; }
    if (HELD.includes(this.st)) return this.held(dt);
    const fl = this.fl = c.topAt(this.p.x, this.p.z, this.p.y + 0.9);
    switch (this.st) {
      case 'idle': P = clip(this.kind === 'thug' ? 'idleB' : 'idle', this.tt); if (Math.hypot(d, dy) < 34 && Math.abs(dy) < 16 && !g.pl.stealth) { this.set('hunt'); g.alert(); g.bark(this.voice, 'see', this.p, 0.7); } break;
      case 'hunt': {
        this.yaw += ang(to - this.yaw) * Math.min(1, dt * 8);
        if (d > 14) g.release(this); const far = this.k.gun ? 12 : d <= 14 && g.token(this) ? 1.6 : 4.4; const reach = Math.abs(dy) < 2.2;
        if (this.k.gun && d < 2.1 && reach && this.cd < 1.2 && g.token(this)) { this.move = 'sidekick'; this.set('wind'); g.warn(this, 0.5); break; }
        if (this.k.gun) { P = POSE.aimGun; if (this.cd < 0 && d < 38 && g.gunTurn() && c.clear(this.chest, h, 1)) { this.set('aim'); break; } }
        else if (g.token(this) && reach && d < 2.3 && this.cd < 0) { this.move = this.k.heavy ? 'lunge' : ['cross', 'hook', 'lunge', 'highkick'][(Math.random() * 4) | 0]; this.set('wind'); g.warn(this, 0.55); break; }
        this.slot += dt * 0.22; const ox = h.x + Math.sin(this.slot) * far, oz = h.z + Math.cos(this.slot) * far; const mx = ox - this.p.x, mz = oz - this.p.z, m = Math.hypot(mx, mz);
        if (m > 0.7 && d < 60) { want = Math.atan2(mx, mz); sp = this.k.speed * (d > 9 ? 1.35 : m > 3 ? 1 : 0.55); }
        break; }
      case 'wind': P = strike(this.move, this.t * 0.8, (this.k.heavy ? 0.75 : 0.55) * 0.8 + 0.12, 1); this.yaw += ang(to - this.yaw) * Math.min(1, dt * 9); if (this.t > (this.k.heavy ? 0.75 : 0.55)) { this.set('hit'); this.v.x = Math.sin(this.yaw) * 7; this.v.z = Math.cos(this.yaw) * 7; } break;
      case 'hit': P = strike(this.move, this.t, 0.1, 1.2, 1.2); if (!this.did && this.t > 0.09) { this.did = true; if (d < 2.4 * this.k.scale && Math.abs(dy) < 1.9) { g.hurtHero(this.k.dmg, this.p, this.k.heavy); g.bark(this.voice, 'hit', this.p, 0.5); } } if (this.t > 0.42) { this.did = false; this.cd = R(0.8, 2); this.set('hunt'); g.release(this); } break;
      case 'aim': { P = POSE.aimGun; this.yaw += ang(to - this.yaw) * Math.min(1, dt * 7); const m = this.muzzle(); g.laser(this, m, h, Math.min(1, this.t / 0.9)); if (this.t > 0.55 && !this.warned) { this.warned = true; g.warn(this, 0.4); } if (this.t > 0.95) { this.warned = false; g.shoot(this, m, h.clone()); this.cd = R(1.6, 3.2); this.set('hunt'); } break; }
      case 'stag': if (this.t < 0.09) { P = POSE.hitB; k = 34; } else P = clip('stagger', (this.t - 0.09) * 1.5); if (this.t > (this.k.heavy ? 0.28 : 0.55) + (this.bind > 0 ? 0.5 : 0)) this.set('hunt'); break;
      case 'block': P = POSE.guard(this.tt); k = 26; this.yaw += ang(to - this.yaw) * Math.min(1, dt * 10); if (this.t > 0.75) { this.cd = R(0.1, 0.7); this.set('hunt'); } break;
      case 'evade': P = clip('backflip', this.t * 0.95); k = 30; if (this.t > 0.5) { this.cd = R(0, 0.5); this.set('hunt'); } break;
      case 'shock': { P = clip('stagger', 0.28 + Math.sin(this.tt * 31) * 0.045 + Math.sin(this.tt * 3) * 0.08); k = 30; if (this.t > (this.stun || 2)) { this.cd = R(0.5, 1.4); this.set('hunt'); } break; }
      case 'yank': P = POSE.hitB; k = 20; this.v.x = (this.pullTo.x - this.p.x) * 11; this.v.z = (this.pullTo.z - this.p.z) * 11; if (this.t > 0.6) this.set('stag'); break;
      case 'fly': P = POSE.hitB; k = 10; spin = this.alive ? -0.5 : -this.t * 5; if (this.p.y <= fl + 0.02 && this.v.y <= 0 && this.t > 0.12) { this.set('down'); g.fx.dust(this.p, 6, 2.5); } break;
      case 'down': P = clip('knock', 0.42 + this.t); if (this.alive && this.t > 1.05) this.set('up'); break;
      case 'up': P = clip('getup', this.t * 1.35); if (this.t > 0.82) this.set('hunt'); break;
      case 'bound': P = POSE.wrapped; k = 14; spin = -1.5 * Math.min(1, this.t * 3); break;
    }
    // walled off: try one way round, then the other, and jump what is low enough
    if (want !== null) { this.round = Math.max(0, (this.round || 0) - dt); if (this.jam > 0.35 && !this.round) { this.jam = 0; this.side = -(this.side || 1); this.round = 1.1; if (this.p.y - fl < 0.1 && this.wallAhead) this.v.y = 12; } if (this.round) want += this.side * (this.v.y > 1 ? 0 : 1.25); }
    if (want !== null) { this.v.x += (Math.sin(want) * sp - this.v.x) * Math.min(1, dt * 8); this.v.z += (Math.cos(want) * sp - this.v.z) * Math.min(1, dt * 8); const s = Math.hypot(this.v.x, this.v.z); if (s > 1.2) { P = gait(this, s, dt, 'walkB'); } }
    else { const f = Math.exp(-dt * (this.st === 'fly' ? 0.6 : 6)); this.v.x *= f; this.v.z *= f; }
    this.v.y -= 24 * dt * (g.airHold > 0 && this.st === 'fly' && this.alive ? 0.12 : 1);
    if (this.st === 'yank') this.v.y = (this.pullTo.y + Math.max(0, 0.5 - this.t) - this.p.y) * 9;
    // walls and roof edges
    const nx = this.p.x + this.v.x * dt, nz = this.p.z + this.v.z * dt, top = c.topAt(nx, nz, this.p.y + 0.9); let block = false; for (const b of c.near(nx, nz, 0.35)) if (b.y1 > this.p.y + 0.9 && b.y0 < this.p.y + 1.6) block = true;
    this.wallAhead = block; const x0 = this.p.x, z0 = this.p.z;
    if (block && this.st === 'fly' && this.bind > 0 && this.wall(1.6)) { if (this.alive) { this.reelTo(this.wall(1.6)); return this.held(dt); } }
    if (block) { if (this.st === 'fly' && Math.hypot(this.v.x, this.v.z) > 7) { g.fx.dust(this.chest, 8, 3); g.snd.play('hit', 0.6); } this.v.x *= -0.25; this.v.z *= -0.25; } else if (top < this.p.y - (dy < -1.2 ? 4.5 : 1.6) && this.st !== 'fly' && this.st !== 'yank' && this.alive) { this.v.x = this.v.z = 0; } else { this.p.x = nx; this.p.z = nz; }
    this.jam = want !== null && Math.hypot(this.p.x - x0, this.p.z - z0) < 0.25 * sp * dt ? (this.jam || 0) + dt : Math.max(0, (this.jam || 0) - dt * 2);
    this.p.y += this.v.y * dt; const f2 = c.topAt(this.p.x, this.p.z, this.p.y + 1.2); if (this.p.y < f2) { this.p.y = f2; if (this.v.y < 0) this.v.y = 0; }
    if (this.st === 'fly' && this.v.y < -17) { // nobody falls to the street: a line always catches them
      const an = V(this.p.x, this.p.y + 9, this.p.z); g.lines.fire(o => o.copy(this.chest), an, { life: 3 }); this.f.u.wrap.value = 1; this.v.set(0, 0, 0); this.set('hang'); this.out(true); }
    if (this.st === 'hang') { P = POSE.wrapped; this.v.set(0, 0, 0); }
    const r = this.f.root; r.position.set(this.p.x, this.p.y + 0.98 * this.k.scale - (this.st === 'bound' ? Math.min(1, this.t * 5) * 0.8 * this.k.scale : 0), this.p.z); r.rotation.set(0, this.yaw, 0); const pv = this.f.pivot.rotation; pv.x += (spin - pv.x) * (Math.abs(spin) > 1.6 ? 1 : Math.min(1, dt * 12)); this.f.pose(P, dt, k);
    if (P === POSE.aimGun) { // rifle on Kite, free hand under the barrel
      const w = Math.min(1, this.t * 6), to = V(h.x, h.y + 0.35, h.z); r.updateMatrixWorld(true); this.f.aim('uaR', 'faR', to, w); this.f.b.uaR.updateWorldMatrix(false, true);
      const hold = this.f.b.haR.localToWorld(V(-0.36, -0.03, 0.03)); this.f.aim('uaL', 'faL', hold, w);
    }
  }
  muzzle() { return V(this.p.x + Math.sin(this.yaw) * 0.85, this.p.y + 1.4, this.p.z + Math.cos(this.yaw) * 0.85); }
}
let _g, _m; const gunG = () => (_g ||= merge([
  { g: box(0.046, 0.066, 0.26, 0, 0.055, 0.07), c: 0x4a4f52 }, { g: box(0.036, 0.03, 0.27, 0, 0.1, 0.075), c: 0x2b2f32 }, { g: box(0.05, 0.05, 0.2, 0, 0.06, 0.29), c: 0x33383b }, { g: box(0.056, 0.012, 0.18, 0, 0.06, 0.29), c: 0xb98a3a }, // receiver, rail, handguard
  { g: cyl(0.013, 0.013, 0.2, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, 0.066, 0.47), c: 0x15181a }, { g: cyl(0.021, 0.019, 0.07, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, 0.066, 0.575), c: 0x1b1f21 }, // barrel and muzzle
  { g: box(0.034, 0.12, 0.045, 0, -0.03, 0.0).rotateX(0.22), c: 0x1d1a18 }, { g: box(0.032, 0.15, 0.055, 0, -0.045, 0.15).rotateX(-0.12), c: 0x22272a }, { g: box(0.036, 0.018, 0.06, 0, -0.115, 0.168), c: 0xb98a3a }, // grip and magazine
  { g: box(0.03, 0.03, 0.16, 0, 0.055, -0.13), c: 0x24282a }, { g: box(0.036, 0.1, 0.035, 0, 0.03, -0.215), c: 0x1d1a18 }, // stock
  { g: new THREE.TorusGeometry(0.024, 0.004, 6, 14).rotateY(Math.PI / 2).translate(0, 0.012, 0.055), c: 0x15181a }, { g: cyl(0.017, 0.017, 0.09, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, 0.135, 0.06), c: 0x15181a }, { g: box(0.03, 0.02, 0.05, 0, 0.115, 0.06), c: 0x2b2f32 }])), gunM = () => (_m ||= std({ color: 0xffffff, vertexColors: true, roughness: 0.4, metalness: 0.6 }, {}));

/* ---------- the Gantry: a runaway dock machine ---------- */
export class Gantry {
  constructor(g, x, z) {
    this.g = g; this.p = V(x, 0, z); this.yaw = 0; this.t = 0; this.st = 'rise'; this.cd = 3; this.alive = true; this.root = new THREE.Group(); g.scene.add(this.root); this.boss = true;
    const paint = std({ vertexColors: true, roughness: 0.55, metalness: 0.35 }, { vsHead: 'attribute float glow;varying float vG;\n', vs: 'vG=glow;', fsHead: 'varying float vG;', color: '{float n=fbm(vViewPosition.xy*.0+wPos.xz*.7+wPos.y);diffuseColor.rgb*=.75+.45*n;}', emissive: 'totalEmissiveRadiance+=vColor.rgb*vG*(2.5+1.5*sin(uTime*9.));' });
    const Y = 0xd08a2e, K = 0x2a2c2f, S = 0x74787a;
    this.body = new THREE.Mesh(merge([
      { g: box(7, 2.2, 5, 0, 0, 0), c: Y }, { g: box(7.3, 0.5, 5.3, 0, -1.1, 0), c: K }, { g: box(5, 1.6, 3.4, 0, 1.8, -0.4), c: Y }, { g: cyl(1.7, 2.1, 1.4, 0, -1.9, 0, 18), c: S }, { g: box(2.6, 1.7, 1.8, 0, 1.6, 2.4), c: K }, { g: box(2.2, 0.5, 0.1, 0, 1.75, 3.32), c: 0xff5530, e: 1 },
      { g: cyl(0.35, 0.4, 5, 2.2, 4, -1.2, 10), c: S }, { g: cyl(0.35, 0.4, 4, 1.3, 3.6, -1.2, 10), c: S }, ...[-3, -1.5, 0, 1.5, 3].map(q => ({ g: box(0.5, 0.05, 5.05, q, 1.12, 0).rotateY(0), c: K })), { g: box(0.8, 0.8, 9, -2.4, 3.1, 1.5), c: Y }, { g: box(0.4, 2.6, 0.4, -2.4, 1.8, 5.6), c: S }, { g: new THREE.TorusGeometry(0.6, 0.18, 8, 16, 4.4).translate(-2.4, 0.1, 5.6), c: S }]), paint); this.body.castShadow = true; this.body.receiveShadow = true; this.root.add(this.body);
    const seg = (L, w) => { const m = new THREE.Mesh(merge([{ g: box(w, L, w * 1.15, 0, -L / 2, 0), c: Y }, { g: cyl(w * 0.8, w * 0.8, w * 1.5, 0, 0, 0, 14).rotateZ(Math.PI / 2), c: K }, { g: cyl(w * 0.2, w * 0.2, L * 0.7, 0, -L / 2, w * 0.85, 8), c: S }]), paint); m.castShadow = true; m.receiveShadow = true; return m; };
    this.legs = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz], i) => { const u = seg(6.4, 1.1), l = seg(7.4, 0.85), ft = new THREE.Mesh(cyl(1.1, 1.5, 0.8, 0, 0.4, 0, 12), std({ color: K })); ft.castShadow = true; g.scene.add(u, l, ft); return { sx, sz, u, l, ft, pos: V(x + sx * 6.4, 0, z + sz * 5.2), from: V(), to: V(), k: 1, i }; });
    const nm = std({ vertexColors: true, roughness: 0.3, metalness: 0.4 }, { vsHead: 'attribute float glow;varying float vG;\n', vs: 'vG=glow;', fsHead: 'varying float vG;', emissive: 'totalEmissiveRadiance+=vColor.rgb*vG*(5.+4.*sin(uTime*12.));' });
    this.nodes = [[3.9, 0.3, 1.2], [-3.9, 0.3, 1.2], [3.9, 0.3, -1.6], [-3.9, 0.3, -1.6], [0, 3, -0.4]].map((o, i) => { const m = new THREE.Mesh(merge([{ g: cyl(0.75, 0.75, 0.4, 0, 0, 0, 16), c: K }, { g: new THREE.IcosahedronGeometry(0.62, 1), c: 0x6ff0e0, e: 1 }, { g: new THREE.TorusGeometry(0.85, 0.13, 8, 20).rotateX(Math.PI / 2), c: S }]), nm); m.position.set(...o); this.body.add(m); const nd = { m, node: true, hp: i === 4 ? 4 : 3, max: i === 4 ? 4 : 3, alive: true, open: i < 4, h: 0, k: { heavy: true, scale: 1 }, i, p: V(), kind: 'node' }; Object.defineProperty(nd, 'chest', { get: () => nd.p.clone() }); nd.hurt = () => this.hitNode(nd); nd.wrap = () => { }; return nd; });
    this.nodes[4].m.visible = false; this.h = 9.2; this.by = -4; this.orbs = [];
  }
  hitNode(n) {
    if (!n.alive || !n.open) return; n.hp--; const g = this.g; g.fx.burst(n.p, 40, 12, { c: 0x7ff5e6, k: 3, life: 0.6, size: 0.16, grav: 9 }); g.snd.play('zap'); g.shake(0.5);
    if (n.hp <= 0) { n.alive = false; n.m.visible = false; g.fx.burst(n.p, 70, 16, { c: 0xffa040, k: 4, life: 0.9, size: 0.3, grav: 10 }); g.snd.play('heavy'); this.st = 'stun'; this.t = 0; g.shake(1); const left = this.nodes.filter(a => a.alive); if (left.length === 1 && !left[0].open) { left[0].open = true; left[0].m.visible = true; g.say('Its main core is open, up on the back!', 'Odile'); } if (!left.length) { this.alive = false; this.st = 'dead'; this.t = 0; g.snd.play('stomp'); g.onBoss(); } }
  }
  update(dt) {
    const g = this.g, h = g.pl.p; this.t += dt; this.cd -= dt; const dx = h.x - this.p.x, dz = h.z - this.p.z, d = Math.hypot(dx, dz), Yd = g.city.yard, hurt = 5 - this.nodes.filter(n => n.alive).length;
    let H = 9.2 + Math.sin(this.t * 1.4) * 0.15, sp = 0; if (this.st === 'rise') { H = Math.min(9.2, -1 + this.t * 5); if (this.t > 2.2) { this.st = 'walk'; this.t = 0; } } if (this.st === 'stun') { H = 4.4; if (this.t > 4) { this.st = 'walk'; this.t = 0; this.cd = 1.2; } } if (this.st === 'dead') { H = 2; if (this.t < 2.5 && Math.random() < 0.4) g.fx.burst(V(this.p.x + R(-3, 3), 4 + R(-1, 2), this.p.z + R(-3, 3)), 14, 9, { c: 0xff9040, k: 3, life: 0.8, size: 0.4, grav: 6 }); }
    this.by += (H - this.by) * Math.min(1, dt * (this.st === 'stun' || this.st === 'dead' ? 5 : 2.6));
    if (this.st === 'walk') { this.yaw += ang(Math.atan2(dx, dz) - this.yaw) * Math.min(1, dt * 0.7); sp = d > 9 ? 3.6 + hurt * 0.5 : 0; if (this.cd < 0 && d < 60) { const r = Math.random(); this.st = d < 17 && r < 0.6 ? 'stomp' : 'volts'; this.t = 0; this.fired = 0; } }
    if (this.st === 'stomp') { H = 11; const L = this.legs[this.t < 0.02 ? (this.sl = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw) > 0 ? 0 : 1) : this.sl]; if (this.t < 0.85) { L.k = 1; L.pos.y = Math.min(5, this.t * 9); L.pos.x += (h.x - L.pos.x) * dt * 1.2; L.pos.z += (h.z - L.pos.z) * dt * 1.2; if (!this.w1) { this.w1 = 1; g.warn(this, 0.85); } } else if (!this.fired) { this.fired = 1; this.w1 = 0; L.pos.y = 0; const q = L.pos.clone(); g.snd.play('stomp'); g.shake(1.3); g.fx.dust(q, 40, 14); g.fx.ring(q, 17, 0xffb060, 0.75); this.wave = { p: q, r: 0 }; } if (this.t > 1.7) { this.st = 'walk'; this.cd = R(1.8, 3) - hurt * 0.2; this.t = 0; } }
    if (this.wave) { const w = this.wave; w.r += dt * 23; const e = Math.hypot(h.x - w.p.x, h.z - w.p.z); if (!w.hit && Math.abs(e - w.r) < 1.6 && h.y < 2.4) { w.hit = 1; g.hurtHero(18, w.p, true); } if (w.r > 17) this.wave = null; }
    if (this.st === 'volts') { if (this.t > 0.25 + this.fired * 0.42 && this.fired < 4 + hurt) { this.fired++; const q = V(h.x + g.pl.v.x * 0.45 + R(-1, 1), 0, h.z + g.pl.v.z * 0.45 + R(-1, 1)); q.y = Math.max(0, h.y > 6 ? h.y - 1 : g.city.floor(q.x, q.z)); this.orbs.push({ p: q, t: 0, air: h.y > 6 }); g.fx.ring(q, 3.4, 0x60e8ff, 0.8); if (this.fired === 1) g.warn(this, 0.7); } if (this.t > 3.2) { this.st = 'walk'; this.cd = R(1.6, 3); this.t = 0; } }
    for (const o of this.orbs) { o.t += dt; if (o.t > 0.8 && !o.done) { o.done = 1; const top = V(this.p.x, this.by + 3, this.p.z); g.bolt(top, o.p); g.snd.play('zap'); g.fx.burst(o.p, 26, 9, { c: 0x80f0ff, k: 3, life: 0.4, size: 0.18 }); if (o.p.distanceTo(V(h.x, h.y - 0.8, h.z)) < 3.4) g.hurtHero(13, o.p); } } this.orbs = this.orbs.filter(o => !o.done);
    this.p.x += Math.sin(this.yaw) * sp * dt; this.p.z += Math.cos(this.yaw) * sp * dt; this.p.x = Math.max(Yd.x - 22, Math.min(Yd.x + 22, this.p.x)); this.p.z = Math.max(Yd.z - 13, Math.min(Yd.z + 13, this.p.z));
    this.root.position.set(this.p.x, this.by, this.p.z); this.root.rotation.set(this.st === 'stun' ? 0.16 : 0, this.yaw, this.st === 'dead' ? 0.25 : Math.sin(this.t * 1.8) * 0.02); this.root.updateMatrixWorld(true);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    for (const L of this.legs) {
      const lx = L.sx * 6.6, lz = L.sz * 5.4, hx = this.p.x + lx * c + lz * s, hz = this.p.z - lx * s + lz * c;
      if (L.k < 1) { L.k = Math.min(1, L.k + dt * 2.2); L.pos.lerpVectors(L.from, L.to, L.k); L.pos.y = Math.sin(L.k * 3.14) * 2; if (L.k === 1) { g.snd.play('land', 1); g.shake(0.25 * Math.max(0, 1 - d / 60)); g.fx.dust(L.pos, 6, 4); } }
      else if (this.st !== 'stomp' && Math.hypot(hx - L.pos.x, hz - L.pos.z) > 2.6 && this.legs.filter(a => a.k < 1).length < 1) { L.from.copy(L.pos); L.to.set(hx + s * sp * 0.5, 0, hz + c * sp * 0.5); L.k = 0; }
      const a = V(L.sx * 3.2, -0.6, L.sz * 2.1).applyMatrix4(this.root.matrixWorld), b = L.pos.clone().add(V(0, 0.6, 0)), D = Math.min(13.6, a.distanceTo(b)), n = b.clone().sub(a).normalize(), hh = Math.sqrt(Math.max(0.1, 6.4 ** 2 - ((D * D + 6.4 ** 2 - 7.4 ** 2) / (2 * D)) ** 2)), mid = a.clone().addScaledVector(n, (D * D + 6.4 ** 2 - 7.4 ** 2) / (2 * D)).add(V(L.sx * c + L.sz * s * 0.6, 1.3, -L.sx * s + L.sz * c * 0.6).normalize().multiplyScalar(hh));
      const put = (m, p, q) => { m.position.copy(p); m.quaternion.setFromUnitVectors(V(0, -1, 0), q.clone().sub(p).normalize()); }; put(L.u, a, mid); put(L.l, mid, b); L.ft.position.copy(L.pos);
    }
    for (const n of this.nodes) n.m.getWorldPosition(n.p);
  }
  dispose() { this.root.removeFromParent(); this.legs.forEach(l => [l.u, l.l, l.ft].forEach(m => m.removeFromParent())); }
}

/* ---------- hero side ---------- */
const CHAINS = [
  [{ clip: 'jab', d: 15, dur: 0.33, hit: 0.14 }, { clip: 'cross', d: 17, dur: 0.36, hit: 0.15 }, { clip: 'sidekick', d: 22, dur: 0.45, hit: 0.19, push: 9 }, { clip: 'spinkick', d: 30, dur: 0.58, hit: 0.2, push: 12, launch: 8, big: true }],
  [{ clip: 'jab', d: 15, dur: 0.33, hit: 0.14 }, { clip: 'hook', d: 17, dur: 0.36, hit: 0.15 }, { clip: 'highkick', d: 22, dur: 0.47, hit: 0.19, push: 9 }, { clip: 'upper', d: 30, dur: 0.55, hit: 0.19, push: 12, launch: 8, big: true }],
  [{ clip: 'lunge', d: 16, dur: 0.36, hit: 0.16 }, { clip: 'jab', d: 15, dur: 0.32, hit: 0.13 }, { clip: 'cross', d: 18, dur: 0.36, hit: 0.15, push: 7 }, { clip: 'jumpkick', d: 30, dur: 0.6, hit: 0.22, push: 13, launch: 8, big: true }]];
export class Combat {
  constructor(o) { Object.assign(this, o); this.list = []; this.hp = 100; this.maxHp = 100; this.focus = 0; this.combo = 0; this.comboT = 0; this.best = 0; this.ammo = 8; this.ammoT = 0; this.net = 0; this.act = null; this.chain = 0; this.chainT = 0; this.inv = 0; this.airHold = 0; this.slow = 0; this.stop = 0; this.alertT = 0; this.warnT = 0; this.tok = []; this.hurtT = 0; this.boss = null; this.downed = 0; this.lasers = []; this.dmg = 1; this.regen = 0; this.level = 1; this.tough = 1; this.allies = []; this.storm = new Storm(this); }
  spawn(kind, x, z, y) { const e = new Enemy(this, kind, x, z, y ?? this.city.topAt(x, z)); this.list.push(e); return e; }
  get active() { return this.list.some(e => e.alive && e.st !== 'idle') || (this.boss && this.boss.alive); }
  clear() { this.unlink(); this.list.forEach(e => e.dispose()); this.list = []; this.boss?.dispose(); this.boss = null; this.lasers.forEach(l => (l.visible = false)); }
  targets() { const a = this.list.filter(e => e.alive && e.st !== 'hang'); if (this.boss) a.push(...this.boss.nodes.filter(n => n.alive && n.open)); return a; }
  alert() { this.alertT = 1; }
  token(e) { if (this.tok.includes(e)) return true; if (this.tok.length < (this.level >= 4 ? 3 : 2) && e.cd < 0.4) { this.tok.push(e); return true; } return false; }
  release(e) { this.tok = this.tok.filter(a => a !== e); }
  gunTurn() { return this.list.filter(e => e.st === 'aim').length < 2; }
  warn(e, t) { this.warnT = t; this.warnE = e; this.snd.play('sense'); }
  bark(who, ev, at, chance = 1) { if (who && Math.random() < chance) this.voiceAt?.(who, ev, at); }
  shake(a) { this.cam.shake = Math.min(1.6, Math.max(this.cam.shake, a)); }
  laser(e, a, b, k) { let l = e.las; if (!l) { l = e.las = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: 0xff4028, transparent: true })); l.frustumCulled = false; this.scene.add(l); this.lasers.push(l); } l.visible = true; l.keep = 0.05; l.material.opacity = 0.25 + k * 0.75; l.material.color.setRGB(1 + k * 5, 0.2 + k, 0.12); l.geometry.attributes.position.array.set([a.x, a.y, a.z, b.x, b.y, b.z]); l.geometry.attributes.position.needsUpdate = true; }
  shoot(e, a, b) { this.snd.play('shot'); this.fx.burst(a, 10, 5, { c: 0xffd080, k: 4, life: 0.12, size: 0.16 }); const d = b.clone().sub(a), L = d.length(); d.normalize(); for (let i = 0; i < L; i += 1.5) this.fx.add(a.x + d.x * i, a.y + d.y * i, a.z + d.z * i, d.x * 20, d.y * 20, d.z * 20, { c: 0xffc070, k: 3, life: 0.12, size: 0.07 }); if (this.pl.p.distanceTo(b) < 1.1 && this.pl.speed < 30) this.hurtHero(e.k.dmg, e.p); }
  bolt(a, b) { const n = 26, p = a.clone(); for (let i = 0; i <= n * 3; i++) { p.lerpVectors(a, b, i / (n * 3)); const w = Math.sin((i / (n * 3)) * 3.14) * 1.1; this.fx.add(p.x + R(-w, w), p.y + R(-w, w), p.z + R(-w, w), 0, 0, 0, { c: 0x90f4ff, k: 4, life: 0.24, size: 0.24 }); } }
  hurtHero(d, from, heavy) {
    if (this.inv > 0 || this.downed || this.god) return; this.hp -= d * (this.ease ?? 1) * (this.storm.on ? 0.5 : 1); this.hurtT = 1; this.inv = 0.45; this.regen = 6; this.combo = 0; this.snd.play('hurt'); if (this.hp > 0) this.bark('Kite', this.hp < 30 ? 'low' : 'hurt', null, this.hp < 30 ? 0.8 : 0.3); this.shake(heavy ? 0.9 : 0.5); this.cancel(); const p = this.pl, a = Math.atan2(p.p.x - from.x, p.p.z - from.z); if (p.state !== 'swing') { p.v.set(Math.sin(a) * (heavy ? 13 : 6), heavy ? 7 : 2.5, Math.cos(a) * (heavy ? 13 : 6)); p.p.y += 0.06; p.set('air'); p.locked = heavy ? 0.45 : 0.22; this.act = { pose: POSE.hitB, t: 0, dur: heavy ? 0.45 : 0.24, free: true }; }
    if (this.hp <= 0) { this.hp = 0; this.downed = 2.6; this.storm.reset(); this.slow = 1.2; this.snd.play('fail'); this.onDefeat(); }
  }
  onDown(e, caught) { this.release(e); this.focus = Math.min(100, this.focus + 14); this.storm.gain(10); this.kos = (this.kos || 0) + 1; this.score(caught ? 60 : 50, caught ? 'Tied up' : 'Knocked out'); if (!this.list.some(q => q.alive)) { this.slow = Math.max(this.slow, 0.55); this.bark('Kite', 'clear', null, 0.6); this.onClear(); } }
  cancel() { if (this.act && this.pl.state === 'scripted') this.pl.set('air'); this.act = null; }

  /* cable link: hook one Magpie, then choose what the other end grabs */
  aimed(from, cone, list) { const o = this.cam.position; let b = null, s = cone; for (const q of list) { const c = q.chest || V(q.x, q.y + 1.3, q.z), d = c.clone().sub(o), D = d.length(), a = Math.acos(Math.max(-1, Math.min(1, d.dot(this.aim) / D))); if (a < s && c.distanceTo(from) < 30) { s = a; b = q; } } return b; }
  linkAim() {
    const L = this.link, from = L.e.chest, others = this.list.filter(e => e.alive && e !== L.e && !HELD.includes(e.st) && this.city.clear(from, e.chest, 1));
    const e = this.aimed(from, 0.17, others); if (e) return { e, at: e.chest };
    const near = this.city.posts.filter(q => Math.abs(q.x - from.x) < 18 && Math.abs(q.z - from.z) < 18 && Math.abs(q.y - L.e.p.y) < 3), post = this.aimed(from, 0.08, near); if (post) return { post, at: V(post.x, post.y + 1.3, post.z) };
    const f = this.aim, o = this.pl.p.clone(); o.y += 0.6; const h = this.city.ray(o.x, o.y, o.z, f.x, f.y, f.z, 34); let p = null, n = null;
    if (h) { p = o.clone().addScaledVector(f, h.t); n = V(h.nx, h.ny, h.nz); } else if (f.y < -0.05) { const t = (o.y - G.curb) / -f.y; if (t < 34) { p = o.clone().addScaledVector(f, t); p.y = this.city.floor(p.x, p.z); n = V(0, 1, 0); } }
    if (p && n.y > -0.5 && p.distanceTo(from) < 30 && this.city.clear(from, p.clone().addScaledVector(n, 0.3), 0.8)) return { p, n, at: p };
    const c = others.sort((a, b) => a.p.distanceTo(L.e.p) - b.p.distanceTo(L.e.p))[0]; if (c && c.p.distanceTo(L.e.p) < 16) return { e: c, at: c.chest };
    const w = L.e.wall(14); return w ? { ...w, at: w.p } : { p: V(L.e.p.x, L.e.fl ?? L.e.p.y, L.e.p.z), n: V(0, 1, 0), at: L.e.p.clone() };
  }
  unlink() { if (this.link) { this.lines.drop(this.link.line); this.link = null; } }
  doLink() {
    const p = this.pl;
    if (!this.link) {
      const free = this.list.filter(e => e.alive && !HELD.includes(e.st)), e = this.aimed(p.p, 0.5, free) || free.sort((a, b) => a.p.distanceTo(p.p) - b.p.distanceTo(p.p))[0]; if (!e || e.p.distanceTo(p.p) > 30 || !this.city.clear(p.p, e.chest, 1.2)) return;
      this.link = { e, t: 3.5, line: this.lines.fire(o => this.hero.hand(1, o), e.chest, { hold: true }) }; e.f.u.wrap.value = Math.max(0.35, e.f.u.wrap.value); if (!e.k.heavy) e.set('stag'); this.slow = Math.max(this.slow, 0.9); this.snd.play('line'); return;
    }
    const { e } = this.link, a = this.linkAim(); this.unlink(); if (!e.alive) return; this.lines.fire(o => o.copy(e.chest), a.at, { life: 0.7 }); this.lines.fire(o => this.hero.hand(-1, o), a.at, { life: 0.3 }); this.snd.play('line'); this.snd.play('zip'); this.slow = 0; this.shake(0.2);
    if (e.k.heavy && e.hp > e.max * 0.45 && e.bind < 40) { // too strong to drag: whoever is on the other end flies to him instead
      if (a.e && !a.e.k.heavy) a.e.reelTo({ e }); else { e.bind += 40; e.f.u.wrap.value = 0.6; e.hurt(20, a.at, { heavy: true, push: 2 }); this.pop('Too strong, weaken him first'); } return; }
    if (a.e && !a.e.k.heavy) a.e.set('stag'); e.reelTo(a.e ? { e: a.e } : a);
  }

  pick(range, dir) { let b = null, s = 1e9; const p = this.pl.p; for (const e of this.targets()) { const q = e.chest, dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.hypot(dx, dy, dz); if (d > range) continue; const a = Math.acos(Math.max(-1, Math.min(1, (dx * dir.x + dz * dir.z) / (Math.hypot(dx, dz) || 1)))); const k = d + a * 3.2 + (e.st === 'down' ? 3 : 0); if (k < s) { s = k; b = e; } } return b; }
  lunge(e, m, reach) {
    const p = this.pl, q = e.chest, d = V(p.p.x - q.x, 0, p.p.z - q.z); if (d.lengthSq() < 0.01) d.set(0, 0, 1); d.normalize(); const to = V(q.x + d.x * reach, e.node ? q.y : e.p.y + 0.95, q.z + d.z * reach); if (!e.node && p.state !== 'ground' && e.st === 'fly') to.y = e.p.y + 0.95;
    p.yaw = Math.atan2(-d.x, -d.z); this.act = { ...m, pose: m.clip ? strike(m.clip, 0, m.hit) : POSE[m.pose], t: 0, from: p.p.clone(), to, e, hitD: false }; this.wasAir = p.state !== 'ground'; p.set('scripted'); p.v.set(0, 0, 0);
  }
  update(dt, inp, wish) {
    const p = this.pl; this.comboT -= dt; if (this.comboT < 0) this.combo = 0; this.chainT -= dt; this.inv -= dt; this.airHold -= dt; this.net -= dt; this.hurtT = Math.max(0, this.hurtT - dt * 2); this.warnT -= dt; this.regen -= dt; if (this.regen < 0 && !this.downed && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + dt * (this.active ? 1.5 : 14)); this.ammoT += dt; if (this.ammoT > 1.3 && this.ammo < 8) { this.ammo++; this.ammoT = 0; } this.alertT -= dt;
    for (const e of this.list) { if (Math.abs(e.p.x - p.p.x) + Math.abs(e.p.z - p.p.z) < 260) e.update(dt); } this.list = this.list.filter(e => { if (e.gone) e.dispose(); return !e.gone; }); this.boss?.update(dt); for (const a of this.allies) a.update(dt); this.tok = this.tok.filter(e => e.alive && ['hunt', 'wind', 'hit'].includes(e.st));
    for (const l of this.lasers) if (l.visible && (l.keep -= dt) < 0) l.visible = false;
    if (this.downed) { this.downed -= dt; if (this.downed <= 0) { this.downed = 0; this.hp = this.maxHp; this.onRespawn(); } return; }
    const near = this.targets().length > 0; p.guard = this.active && p.state === 'ground';
    const dir = p.hasInput ? p.move.clone().normalize() : V(Math.sin(inp.yaw), 0, Math.cos(inp.yaw)); const free = !this.act || (this.act.hitD && this.act.t > this.act.dur * 0.62) || this.act.free;
    this.hold = inp.attack ? (this.hold || 0) + dt : 0;
    this.storm.update(dt); if (free && this.storm.use(inp, dir)) return;
    if (near && free && p.state !== 'launch' && p.locked <= 0) {
      if (inp.finishP && this.focus >= 100) { const e = this.pick(8, dir); if (e && !e.node) { this.focus = 0; this.inv = 1.6; this.lunge(e, { clip: 'spinkick', d: 999, dur: 0.8, hit: 0.34, push: 16, launch: 10, big: true, fin: true, k: 14 }, 1); this.slow = 0.9; this.cam.fin = 1; this.snd.play('slow'); this.bark('Kite', 'finish'); return; } }
      if (inp.strikeP) { const e = this.pick(30, dir); if (e && this.city.clear(p.p, e.chest, 1.2)) { const D = e.chest.distanceTo(p.p); this.lines.fire(o => this.hero.hand(1, o), e.chest, { life: 0.4 }); this.snd.play('line'); this.lunge(e, { clip: 'jumpkick', d: 20, dur: 0.2 + D * 0.016, hit: 0.1 + D * 0.0145, push: 10, pull: true, delay: 0.07 }, e.node ? 1.2 : 0.95); this.inv = Math.max(this.inv, 0.3); return; } }
      if (inp.attackP) { const air = p.state !== 'ground', e = this.pick(air ? 11 : 8, dir); if (e) { if (this.chainT < 0) this.chain = 0; if (this.chain % 4 === 0) this.set4 = ((this.set4 ?? 2) + 1) % 3; const m = CHAINS[this.set4][this.chain % 4]; const D = e.chest.distanceTo(p.p); this.lunge(e, { ...m, hit: m.hit + Math.max(0, D - 2) * 0.012, dur: m.dur + Math.max(0, D - 2) * 0.012 }, /kick/.test(m.clip) ? 1.15 : 0.92); this.chain++; this.chainT = 0.95; this.snd.play('whiff'); return; } }
      if (this.hold > 0.3 && !this.rose && p.state === 'ground') { const e = this.pick(4, dir); if (e && !e.k.heavy) { this.rose = true; this.lunge(e, { clip: 'upper', d: 14, dur: 0.36, hit: 0.13, launch: 12.5, push: 0.6, rise: true }, 0.9); return; } }
    }
    if (!inp.attack) this.rose = false;
    if (inp.shootP && this.ammo > 0 && p.locked <= 0) { const e = this.pick(38, dir); if (e && !e.node) { this.ammo--; this.ammoT = 0; const h = this.sh = -(this.sh || 1); const c = e.chest; this.lines.fire(o => this.hero.hand(h, o), c, { life: 0.18 }); this.snd.play('line', 0.7); this.fx.burst(c, 8, 3, { c: 0xffe0a0, k: 2, life: 0.3, size: 0.08 }); e.wrap(34); if (p.state === 'ground') { p.yaw = Math.atan2(c.x - p.p.x, c.z - p.p.z); this.act = { pose: POSE.shoot(h), t: 0, dur: 0.16, free: true, k: 34 }; } } }
    if (inp.linkP && p.locked <= 0) this.doLink();
    if (this.link) { const L = this.link; L.t -= dt; if (!L.e.alive || L.t < 0 || L.e.p.distanceTo(p.p) > 38) this.unlink(); else { L.line.u.b.value.copy(L.e.chest); L.at = this.linkAim(); } }
    if (inp.gadgetP && this.net <= 0) { this.net = 12; this.fx.ring(V(p.p.x, p.p.y - 0.9, p.p.z), 11, 0xffd080, 0.55); this.snd.play('zip'); this.shake(0.5); for (const e of this.list) if (e.alive && e.p.distanceTo(p.p) < 11) { this.lines.fire(o => o.copy(p.p), e.chest, { life: 0.4 }); e.wrap(70); } }
    if (inp.healP && this.focus >= 34 && this.hp < this.maxHp) { this.focus -= 34; this.hp = Math.min(this.maxHp, this.hp + 38); this.snd.play('heal'); this.fx.burst(p.p, 22, 2.5, { c: 0x9ff0c0, k: 2, life: 0.8, size: 0.1, grav: -3 }); }
    if (inp.dodgeP && (p.state === 'ground' || this.act) && !this.act?.dodge && !this.act?.storm) {
      const tight = this.warnT > 0 && this.warnT < 0.5; this.act = { dodge: true, pose: clip('roll', 0.1), t: 0, dur: 0.5, dir: p.hasInput ? p.move.clone().normalize() : dir.clone().negate(), k: 26 }; this.inv = 0.42; p.set('scripted'); this.snd.play('dodge'); this.act.y = Math.atan2(this.act.dir.x, this.act.dir.z); p.yaw = this.act.y;
      if (tight) { this.slow = 0.75; this.focus = Math.min(100, this.focus + 12); this.snd.play('slow'); this.score(20, 'Perfect dodge'); this.bark('Kite', 'dodge', null, 0.7); this.storm.gain(10); this.inv = 0.9; }
    }
    const a = this.act; if (!a) return; a.t += dt; if (a.clip) a.pose = strike(a.clip, a.t, a.hit, a.fin ? 0.8 : 1.55, a.fin ? 0.7 : 1.15);
    if (a.storm) { a.run(a, dt); return; }
    if (a.free) { if (a.t > a.dur) this.act = null; return; }
    if (a.dodge) { a.pose = clip('roll', 0.1 + a.t * 2.6); const dv = 15 - a.t * 12; p.v.set(a.dir.x * dv, -3, a.dir.z * dv); p.moveCollide(dt); if (a.t > a.dur) { this.act = null; p.set(p.p.y - 0.96 <= this.city.topAt(p.p.x, p.p.z, p.p.y) + 0.1 ? 'ground' : 'air'); p.v.multiplyScalar(0.5); } return; }
    const st = a.delay || 0, u = Math.max(0, Math.min(1, (a.t - st) / Math.max(0.02, a.hit - st))), s = u * u * (3 - 2 * u); if (!a.hitD) { p.p.lerpVectors(a.from, a.to, s); if (a.pull) p.p.y += Math.sin(u * 3.14) * 0.8; if (a.pose === POSE.kick) { a.spin = (1 - u) * -3.6; } }
    if (a.t >= a.hit && !a.hitD) {
      a.hitD = true; a.spin = 0; const e = a.e; if (e.reads?.(a)) { this.snd.play('whiff'); this.pop('Dodged'); } else if (e.alive) { this.combo++; this.comboT = 3.2; this.best = Math.max(this.best, this.combo); const dm = a.d * this.dmg * (this.storm.on ? 1.5 : 1) * (1 + Math.min(0.6, this.combo * 0.02)); e.hurt(dm, p.p, { launch: a.launch || (e.st === 'fly' ? 4.5 : 0), push: a.push || 4, heavy: a.big }); this.focus = Math.min(100, this.focus + 4.5); const c = e.chest; this.storm.onHit(e); this.fx.burst(c, a.big ? 34 : 16, a.big ? 13 : 8, { c: 0xffd9a0, k: 3, life: 0.28, size: 0.11 }); if (a.big) this.fx.ring(V(c.x, e.p.y ?? c.y, c.z), 3.4, 0xffcf90, 0.35); this.snd.play(a.big ? 'heavy' : 'hit'); this.shake(a.big ? 0.65 : 0.28); this.stop = a.big ? 0.095 : 0.05; this.score(a.big ? 12 : 6); }
      if (a.rise) { p.v.set(0, 12.5, 0); this.airHold = 0.9; } else if (this.wasAir || e.st === 'fly' && e.p.y > e.fl + 1.2 && !e.boss) { p.v.set(0, 3.2, 0); this.airHold = 0.7; if (e.alive && !e.node) e.v.y = 3; } else p.v.set(0, 0, 0); if (e.node) { p.v.set(Math.sin(p.yaw + 3.14) * 12, 12, Math.cos(p.yaw + 3.14) * 12); this.act = null; p.set('air'); p.regrab = 0.3; return; }
    }
    if (a.hitD) { if (a.rise || this.airHold > 0) { p.v.y -= (a.rise ? 22 : 5) * dt; p.p.addScaledVector(p.v, dt); } if (a.t > a.dur) { this.act = null; p.set(p.p.y - 0.95 <= this.city.topAt(p.p.x, p.p.z, p.p.y) + 0.15 ? 'ground' : 'air'); if (p.state === 'air') p.v.y = 1; } }
  }
}
