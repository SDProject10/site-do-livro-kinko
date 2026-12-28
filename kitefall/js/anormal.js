// The Anormal Family, who fight beside Kite, and The Concept: something from outside time that wants history to start over.
import * as THREE from '../vendor/three.module.min.js';
import { Enemy } from './combat.js';
import { Figure, POSE, col, SKIN_TONES } from './rig.js';
import { clip, gait, strike, length } from './moves.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ang = a => Math.atan2(Math.sin(a), Math.cos(a)), R = (a, b) => a + Math.random() * (b - a), PAPER = 0xf4f1ea;

/* ---------- the Family ---------- */
export const FAMILY = {
  tome: { name: 'Tomé', scale: 1.1, tint: 0xe0533a, skin: 2, hair: 0x1a1310, clips: ['hook', 'upper', 'lunge'], cd: 7 },     // can weigh as much as he likes
  ines: { name: 'Inês', scale: 0.98, tint: 0x27b3a5, skin: 0, hair: 0x3a1c10, clips: ['spinkick', 'highkick', 'cross'], cd: 6 }, // is in three places at once
  lina: { name: 'Vó Lina', scale: 0.93, tint: 0x9a6ae0, skin: 1, hair: 0xd8d4cc, clips: ['jab', 'cross', 'sidekick'], cd: 9 },   // sews torn time together
  bento: { name: 'Bento', scale: 0.86, tint: 0xf2b632, skin: 2, hair: 0x22140d, clips: ['jumpkick', 'jab', 'spinkick'], cd: 8 }, // skips a few seconds, his or yours
};
export class Ally {
  constructor(g, who, x, y, z, slot) {
    const k = this.k = FAMILY[who]; this.g = g; this.who = who; this.p = V(x, y, z); this.v = V(); this.yaw = R(0, 6); this.st = 'idle'; this.t = 0; this.tt = R(0, 9); this.slot = slot; this.cd = R(0.5, 1.5); this.sp = R(1.5, 4); this.n = 0;
    const pal = []; pal[0] = col(0x20243f); pal[1] = col(k.tint); pal[4] = col(SKIN_TONES[k.skin]); pal[5] = col(0x15172a); pal[7] = col(0xb9b2a0); pal[8] = pal[14] = col(k.hair); pal[9] = col(0x17151c); pal[13] = col(0x3b2413, 0.55); this.f = new Figure(g.scene, { body: who, palette: pal, scale: k.scale });
  }
  set(s) { this.st = s; this.t = 0; }
  get chest() { return V(this.p.x, this.p.y + 1.25 * this.k.scale, this.p.z); }
  hop(to, then) { this.a = this.p.clone(); this.b = to; this.then = then; const d = this.a.distanceTo(to); this.dur = Math.min(1.3, 0.32 + d * 0.022); this.arc = Math.min(12, 1 + d * 0.13); this.flip = d > 7 ? ['backflip', 'sideflip', 'twist', 'butterfly'][(Math.random() * 4) | 0] : null; if (d > 1) this.yaw = Math.atan2(to.x - this.a.x, to.z - this.a.z); this.set('hop'); }
  near(e, r) { const h = this.g.pl.p, a = e.boss ? Math.atan2(h.x - e.p.x, h.z - e.p.z) + 1.3 + this.slot * 1.2 : Math.atan2(this.p.x - e.p.x, this.p.z - e.p.z); if (e.boss) r = Math.max(r, 1.5); const x = e.p.x + Math.sin(a) * r, z = e.p.z + Math.cos(a) * r; return V(x, this.g.city.topAt(x, z, e.p.y + 1), z); }
  hit(e, d, o) { if (!e.alive) return; e.hurt(d * this.g.dmg, this.p, o); this.g.fx.burst(e.chest, 14, 7, { c: this.k.tint, k: 3, life: 0.3, size: 0.11 }); this.g.snd.play('hit', 0.6); }
  power(foes) {
    const g = this.g, o = foes[0]; g.bark(this.k.name, 'power', this.p, 0.75); this.sp = this.k.cd * R(0.9, 1.3);
    if (this.who === 'tome') { this.hop(this.near(o, 0.6), () => { g.fx.ring(this.p, 6, this.k.tint, 0.6); g.fx.dust(this.p, 20, 8); g.snd.play('stomp'); g.shake(0.5); for (const e of foes) if (e.p.distanceTo(this.p) < 5) this.hit(e, 34, { launch: 6, push: 6, heavy: true }); this.set('land'); }); this.arc += 3; }
    else if (this.who === 'ines') { this.q = foes.slice(0, 3); while (this.q.length < 3) this.q.push(o); this.set('echo'); }
    else if (this.who === 'lina') { g.hp = Math.min(g.maxHp, g.hp + 16); g.lines.fire(q => this.f.b.haL.getWorldPosition(q), q => q.copy(g.pl.p), { life: 0.6 }); g.fx.burst(g.pl.p, 18, 2.5, { c: this.k.tint, k: 2.5, life: 0.8, size: 0.1, grav: -3 }); for (const e of foes.slice(0, 2)) { g.lines.fire(q => this.f.b.haR.getWorldPosition(q), q => q.copy(e.chest), { life: 0.7 }); e.wrap(45); } g.snd.play('line', 0.7); this.yaw = Math.atan2(o.p.x - this.p.x, o.p.z - this.p.z); this.set('sew'); }
    else { for (const e of foes.slice(0, 3)) if (!e.k.heavy && e.st !== 'fly' && e.st !== 'down') { e.stun = 3; e.set('shock'); g.fx.ring(e.p, 1.8, this.k.tint, 0.6); } g.snd.play('slow'); this.hop(this.near(o, 1.1), () => { this.n = 0; this.set('strike'); this.e = o; }); }
  }
  update(dt) {
    const g = this.g, h = g.pl.p, c = g.city, f = this.f; this.t += dt; this.tt += dt; this.cd -= dt; this.sp -= dt; let P = clip('idle', this.tt), k = 12;
    const foes = g.list.filter(e => e.alive && !['idle', 'hang', 'reel', 'pinned', 'tied'].includes(e.st) && e.p.distanceTo(this.p) < 32 && Math.abs(e.p.y - this.p.y) < 9).sort((a, b) => a.p.distanceTo(this.p) - b.p.distanceTo(this.p));
    if (this.st === 'idle') {
      const gy = c.topAt(h.x, h.z, h.y), a = g.pl.yaw + Math.PI + (this.slot - 1.5) * 0.62, r = 3.4 + (this.slot % 2) * 1.3, gx = h.x + Math.sin(a) * r, gz = h.z + Math.cos(a) * r, G = V(gx, c.topAt(gx, gz, Math.max(gy, h.y - 1) + 1.5), gz), d = Math.hypot(gx - this.p.x, gz - this.p.z);
      if (foes.length && this.sp < 0) { this.power(foes); }
      else if (foes.length && this.cd < 0) { const e = foes[Math.min(foes.length - 1, this.slot % 3)]; this.e = e; this.n = (Math.random() * 3) | 0; if (e.p.distanceTo(this.p) < 1.9) this.set('strike'); else this.hop(this.near(e, 1.1), () => this.set('strike')); }
      else if (!foes.length && (d > 26 || Math.abs(G.y - this.p.y) > 2.2) && this.t > 0.35 && Math.abs(G.y - (h.y - 0.95)) < 7 && g.pl.state !== 'swing') this.hop(G);
      else if (!foes.length && d > 1.3 && Math.abs(G.y - this.p.y) <= 2.2) { const sp = Math.min(9, 1.6 + d * 1.1); this.yaw += ang(Math.atan2(gx - this.p.x, gz - this.p.z) - this.yaw) * Math.min(1, dt * 9); const x = this.p.x + Math.sin(this.yaw) * sp * dt, z = this.p.z + Math.cos(this.yaw) * sp * dt, y = c.topAt(x, z, this.p.y + 0.6); if (y > this.p.y - 1.2 && !c.near(x, z, 0.3).some(b => b.y1 > this.p.y + 0.6 && b.y0 < this.p.y + 1.6)) { this.p.set(x, y, z); P = gait(this, sp, dt); } }
      else if (foes.length) { this.yaw += ang(Math.atan2(foes[0].p.x - this.p.x, foes[0].p.z - this.p.z) - this.yaw) * Math.min(1, dt * 8); P = clip('guard', this.tt); }
    } else if (this.st === 'hop') {
      const u = Math.min(1, this.t / this.dur); this.p.lerpVectors(this.a, this.b, u); this.p.y += Math.sin(u * Math.PI) * this.arc; P = this.flip && u > 0.25 ? clip(this.flip, (u - 0.25) / 0.75 * length(this.flip)) : clip('leap', this.t * 1.1); if (u >= 1) { const q = this.then; this.then = null; this.set('land'); q?.(); }
    } else if (this.st === 'land') { P = clip('land', 0.15 + this.t * 1.6); if (this.t > 0.3) this.set('idle'); }
    else if (this.st === 'strike') {
      const e = this.e, m = this.k.clips[this.n % 3]; P = strike(m, this.t, 0.2); k = 24; if (e?.alive) this.yaw += ang(Math.atan2(e.p.x - this.p.x, e.p.z - this.p.z) - this.yaw) * Math.min(1, dt * 16); if (this.t > 0.2 && !this.did) { this.did = true; if (e?.alive && e.p.distanceTo(this.p) < 2.6) this.hit(e, 13, { push: 4 }); }
      if (this.t > 0.5) { this.did = false; this.n++; this.set(e?.alive && e.p.distanceTo(this.p) < 2.4 && Math.random() < 0.6 ? 'strike' : 'idle'); if (this.st === 'idle') this.cd = R(0.7, 1.9); }
    } else if (this.st === 'echo') {
      const i = Math.floor(this.t / 0.26), e = this.q[i]; if (!e) this.set('idle'); else { if (this.i !== i) { this.i = i; g.fx.burst(this.chest, 22, 3, { c: this.k.tint, k: 2.6, life: 0.45, size: 0.14 }); if (e.alive) { this.p.copy(this.near(e, 1.1)); const a = R(0, 6.28); this.p.x = e.p.x + Math.sin(a); this.p.z = e.p.z + Math.cos(a); this.yaw = a + Math.PI; g.fx.burst(this.chest, 22, 3, { c: this.k.tint, k: 2.6, life: 0.45, size: 0.14 }); this.hit(e, 15, { push: 3 }); } } P = strike(this.k.clips[i % 3], (this.t % 0.26) + 0.1, 0.16); k = 40; } if (this.st === 'idle') this.i = -1;
    } else if (this.st === 'sew') { P = POSE.shoot(this.t < 0.3 ? 1 : -1); if (this.t > 0.7) this.set('idle'); }
    if (this.st !== 'hop' && this.st !== 'echo') { const y = c.topAt(this.p.x, this.p.z, this.p.y + 1); this.p.y += (y - this.p.y) * Math.min(1, dt * 12); }
    f.root.position.set(this.p.x, this.p.y + 0.98 * this.k.scale, this.p.z); f.root.rotation.set(0, this.yaw, 0); f.pose(P, dt, k);
  }
  dispose() { this.f.dispose(); }
}

/* ---------- The Concept ---------- */
const HP = 3000;
export class Blank extends Enemy {
  constructor(g, x, z, sky) {
    super(g, 'blank', x, z, g.city.topAt(x, z)); this.sky = sky; this.hp = this.max = HP; this.phase = 1; this.boss = true; this.set('rise'); this.trail = []; this.trT = 0; this.cd = 2; this.last = ''; this.cuts = [];
    this.cutG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  }
  wrap() { if (this.st !== 'stun') this.g.fx.burst(this.chest, 10, 5, { c: PAPER, k: 1.5, life: 0.3, size: 0.09 }); } // cables find nothing to hold
  reelTo() { this.wrap(); }
  hurt(d, from) {
    if (!this.alive || this.st === 'rise' || this.st === 'turn') return; d = Math.min(d, 150) * (this.st === 'stun' ? 1.4 : 1); this.hp -= d; this.f.u.flash.value = 0.16; this.g.fx.burst(this.chest, 6, 6, { c: 0x111111, k: 1, solid: 1, life: 0.5, size: 0.12, grav: 8 });
    if (this.st === 'rewind' && (this.brk -= d) <= 0) { this.set('stun'); this.g.snd.play('thunder'); this.g.pop('History holds'); this.g.bark('The Concept', 'hurt'); this.g.shake(0.8); }
    const floor = HP * (3 - this.phase) / 3; if (this.phase < 3 && this.hp <= floor) { this.hp = floor; this.phase++; this.clearCuts(); this.set('turn'); this.g.snd.play('surge'); }
    else if (this.hp <= 0) { this.hp = 0; this.clearCuts(); this.set('end'); this.alive = false; this.outT = 0; this.g.slow = 1.6; this.g.snd.play('thunder'); this.g.list.forEach(e => { if (e !== this && e.alive) e.hurt(999, this.p, { heavy: true }); }); }
  }
  blink(to) { this.g.bark('The Concept', 'blink', null, 0.6); const g = this.g, m = () => { for (let i = 0; i < 26; i++) { const a = R(0, 6.28), y = R(0, 2.6); g.fx.add(this.p.x + Math.sin(a) * 0.5, this.p.y + y, this.p.z + Math.cos(a) * 0.5, R(-1, 1), R(-3, 3), R(-1, 1), { c: i % 3 ? PAPER : 0x080808, k: i % 3 ? 2 : 1, solid: i % 3 ? 0 : 1, life: 0.5, size: 0.2 }); } }; m(); to.y = g.city.topAt(to.x, to.z, g.pl.p.y + 1); this.p.copy(to); m(); g.snd.play('whiff'); }
  // a line drawn through the world; a moment later everything on it is struck out
  cut(x, z, a, L, wait) { const g = this.g, y = g.city.topAt(x, z, this.p.y + 1) + 0.06, m = new THREE.Mesh(this.cutG, new THREE.MeshBasicMaterial({ color: 0x050505, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); m.position.set(x, y, z); m.rotation.y = a; m.scale.set(0.1, 1, L); m.renderOrder = 5; g.scene.add(m); this.cuts.push({ m, x, y, z, a, L, t: -wait }); }
  clearCuts() { for (const c of this.cuts) { c.m.removeFromParent(); c.m.material.dispose(); } this.cuts = []; }
  runCuts(dt) {
    const g = this.g, h = g.pl.p; for (const c of this.cuts) { c.t += dt; const sx = Math.sin(c.a), cz = Math.cos(c.a);
      if (c.t < 0) { c.m.scale.set(0.1 + 0.12 * Math.max(0, 1 + c.t), 1, c.L * Math.min(1, 1.15 + c.t * 0.6)); continue; }
      if (!c.hit) { c.hit = true; c.m.material.color.setRGB(7, 7, 7.5); g.snd.play('zap', 0.6); for (let i = 0; i < 34; i++) { const u = R(-0.5, 0.5) * c.L; g.fx.add(c.x + sx * u, c.y, c.z + cz * u, R(-1, 1), R(5, 15), R(-1, 1), { c: PAPER, k: 3, life: 0.4, size: 0.2 }); } const dx = h.x - c.x, dz = h.z - c.z, al = dx * sx + dz * cz, off = Math.abs(dx * cz - dz * sx); if (off < 1.15 && Math.abs(al) < c.L / 2 && h.y - 0.95 < c.y + 2.4) g.hurtHero(16, V(c.x, c.y, c.z), true); }
      c.m.scale.x = 0.9 * Math.max(0.01, 1 - c.t * 2.6); c.m.material.opacity = Math.max(0, 1 - c.t * 2.6); if (c.t > 0.4) { c.gone = true; c.m.removeFromParent(); c.m.material.dispose(); } } this.cuts = this.cuts.filter(c => !c.gone);
  }
  drafts(n) { for (let i = 0; i < n; i++) { const a = i / n * 6.28 + R(0, 1), x = this.p.x + Math.sin(a) * 6, z = this.p.z + Math.cos(a) * 6, e = this.g.spawn(i === 2 ? 'draftBig' : 'draft', x, z); e.set('hunt'); this.g.fx.ring(e.p, 2.4, PAPER, 0.6); } }
  choose(d) {
    const o = d > 11 ? ['blink', 'lines', 'lines'] : ['wind', 'wind', 'lines', 'blink']; if (this.phase > 1 && this.hp < HP * (4 - this.phase) / 3 - 120) o.push('rewind'); if (this.phase > 1 && this.g.list.filter(e => e.alive).length < 2) o.push('call');
    let m; do m = o[(Math.random() * o.length) | 0]; while (m === this.last && o.some(q => q !== m)); this.last = m; this.did = 0;
    if (m === 'blink') { const p = this.g.pl, a = p.yaw + Math.PI + R(-0.5, 0.5); this.blink(V(p.p.x + Math.sin(a) * 2.1, 0, p.p.z + Math.cos(a) * 2.1)); m = 'wind'; } if (m === 'wind') { this.n = 0; this.move = 'hook'; this.g.warn(this, 0.5); } if (m === 'lines') this.g.bark('The Concept', 'cut', null, 0.7); if (m === 'call') this.g.bark('The Concept', 'call'); if (m === 'rewind') { this.brk = 130 + this.phase * 30; this.g.warn(this, 0.6); this.g.say('It is winding the day back. Hit it, now!', 'Inês'); } this.set(m);
  }
  update(dt) {
    const g = this.g, h = g.pl.p, c = g.city, s = this.k.scale; this.t += dt; this.tt += dt; this.cd -= dt; this.f.u.flash.value = Math.max(0, this.f.u.flash.value - dt * 5); this.f.u.storm.value = 0; this.runCuts(dt);
    if ((this.trT -= dt) < 0) { this.trT = 0.25; this.trail.push(h.clone()); if (this.trail.length > 14) this.trail.shift(); }
    const dx = h.x - this.p.x, dz = h.z - this.p.z, d = Math.hypot(dx, dz), to = Math.atan2(dx, dz), face = q => { this.yaw += ang(to - this.yaw) * Math.min(1, dt * q); }; let P = clip('idle', this.tt * 0.6), k = 12, lift = 0, fast = 1 + (this.phase - 1) * 0.16;
    switch (this.st) {
      case 'rise': P = POSE.star; k = 5; lift = 2.5 * Math.max(0, 1 - this.t / 2.4); face(3); if (Math.random() < 0.5) g.fx.add(this.p.x + R(-2, 2), this.p.y + R(0, 5), this.p.z + R(-2, 2), 0, R(-2, 2), 0, { c: PAPER, k: 2, life: 0.6, size: 0.12 }); if (this.t > 2.4) this.set('hunt'); break;
      case 'hunt': face(6); if (d > 2.6) { const v = (d > 9 ? 5.4 : 2.8) * fast; this.p.x += Math.sin(this.yaw) * v * dt; this.p.z += Math.cos(this.yaw) * v * dt; P = gait(this, v, dt, 'walkB'); } if (this.cd < 0 && !g.downed) this.choose(d); break;
      case 'wind': case 'swipe': { // three blows, each one with its own tell
        const T = 0.5 / fast; P = strike(this.move, this.t, T, 0.9, 1.3); k = 20; if (this.t < T) { face(9); const v = Math.min(9, Math.max(0, (d - 1.7) * 5)); this.p.x += Math.sin(this.yaw) * v * dt; this.p.z += Math.cos(this.yaw) * v * dt; } else if (!this.did) { this.did = 1; if (d < 3.1 && Math.abs(h.y - 0.95 - this.p.y) < 2.4) g.hurtHero(this.k.dmg, this.p, this.n === 2); this.cut(this.p.x + Math.sin(this.yaw) * 3, this.p.z + Math.cos(this.yaw) * 3, this.yaw, 6, 0.35); }
        if (this.t > T + 0.32) { this.did = 0; if (++this.n < 1 + this.phase) { this.move = ['hook', 'cross', 'spinkick'][this.n % 3]; this.set('swipe'); g.warn(this, 0.4); } else { this.cd = R(1, 1.9) / fast; this.set('hunt'); } } break; }
      case 'lines': { P = this.t < 0.5 ? POSE.windup : POSE.shoot(-1); face(5); const n = 3 + this.phase * 2; if (this.t > 0.3 + this.did * 0.24 && this.did < n) { const lead = 0.4, x = h.x + g.pl.v.x * lead, z = h.z + g.pl.v.z * lead; this.cut(x + R(-1, 1), z + R(-1, 1), R(0, 6.28), 16, 0.85); if (this.phase === 3 && this.did % 3 === 0) this.cut(x, z, R(0, 6.28), 22, 1.05); if (!this.did) g.warn(this, 0.8); this.did++; g.snd.play('zip'); } if (this.t > 0.9 + n * 0.24) { this.cd = R(0.8, 1.6) / fast; this.set('hunt'); } break; }
      case 'call': P = POSE.star; lift = Math.sin(Math.min(1, this.t) * Math.PI) * 0.8; if (this.t > 0.7 && !this.did) { this.did = 1; this.drafts(this.phase + 1); g.snd.play('radio'); } if (this.t > 1.4) { this.cd = 1.4; this.set('hunt'); } break;
      case 'rewind': { // unless he is hit hard enough, the last few seconds never happened
        P = POSE.star; k = 7; lift = Math.min(1, this.t) * 0.6; if (Math.random() < 0.8) { const a = this.t * -9 + R(0, 1), r = 4 - this.t; g.fx.add(this.p.x + Math.sin(a) * r, this.p.y + R(0, 3), this.p.z + Math.cos(a) * r, -Math.sin(a) * 3, 0, -Math.cos(a) * 3, { c: PAPER, k: 2.4, life: 0.6, size: 0.14 }); }
        if (this.t > 3) { const top = HP * (4 - this.phase) / 3; this.hp = Math.min(top, this.hp + 260); const q = this.trail[0]; g.cancel(); if (q && g.pl.state !== 'launch') { g.fx.burst(h, 30, 6, { c: PAPER, k: 2, life: 0.5, size: 0.14 }); g.pl.p.copy(q); g.pl.v.set(0, 0, 0); g.pl.set('air'); g.fx.burst(q, 30, 6, { c: PAPER, k: 2, life: 0.5, size: 0.14 }); } g.combo = 0; g.snd.play('slow'); g.shake(0.8); g.pop('That did not happen'); this.cd = 1.4; this.set('hunt'); } break; }
      case 'stun': P = clip('stagger', 0.3 + Math.sin(this.tt * 3) * 0.12); if (this.t > 3.2) { this.cd = 0.6; this.set('hunt'); } break;
      case 'turn': P = POSE.star; k = 6; lift = Math.sin(Math.min(1, this.t / 2.2) * Math.PI) * 2.2; if (this.t > 0.9 && !this.did) { this.did = 1; const p2 = this.phase === 2; this.sky(p2 ? 'night' : 'dusk'); g.shake(1.2); g.fx.ring(this.p, 26, PAPER, 1); this.drafts(p2 ? 2 : 3); if (p2) g.say('There. It was always night here. You will not remember it being otherwise.', 'The Concept'); else g.say('I will start again. There will be no city, and no one to miss it.', 'The Concept'); } if (this.t > 2.2) { this.did = 0; this.cd = 0.8; this.set('hunt'); } break;
      case 'win': { // it gets back up; there was never anyone there to hurt
        const u = Math.min(1, this.t / 3), up = u * u * (3 - 2 * u); P = this.t < 0.8 ? POSE.crouch : POSE.star; k = 3; face(3); lift = up * 5.5 + Math.sin(this.tt * 1.1) * 0.3 * up; this.f.u.scar.value = Math.max(0, 1.6 - this.t * 0.5); this.f.u.storm.value = up * (this.glow || 0.25);
        for (let i = 0; i < 2; i++) { const a = R(0, 6.28), r = R(2, 6); g.fx.add(this.p.x + Math.sin(a) * r, this.p.y + lift + R(-2, 3), this.p.z + Math.cos(a) * r, -Math.sin(a) * r, 0, -Math.cos(a) * r, { c: i ? PAPER : 0x7ff5ea, k: 2.6, life: 0.9, size: 0.12 }); } this.high = this.p.y + lift + 1; break; }
      case 'end': P = this.t < 0.5 ? clip('stagger', this.t) : POSE.crouch; k = 7; this.outT += dt; this.f.u.scar.value = 1 + this.t * 1.2; if (this.t > 2.2) this.set('win'); for (let i = 0; i < 3; i++) g.fx.add(this.p.x + R(-0.5, 0.5), this.p.y + R(0, 2.2), this.p.z + R(-0.5, 0.5), R(-1, 1), R(1, 5), R(-1, 1), { c: PAPER, k: 2.2, life: 1.1, size: 0.14, grav: -1.5 }); break;
    }
    const Y = c.yard; if (this.arena) { this.p.x = Math.max(Y.x - 27, Math.min(Y.x + 27, this.p.x)); this.p.z = Math.max(Y.z - 19, Math.min(Y.z + 19, this.p.z)); } this.p.y = c.topAt(this.p.x, this.p.z, this.p.y + 1);
    const r = this.f.root; r.position.set(this.p.x, this.p.y + 0.98 * s + lift, this.p.z); r.rotation.set(0, this.yaw, 0); this.f.pose(P, dt, k);
  }
  dispose() { this.clearCuts(); this.cutG.dispose(); super.dispose(); }
}
