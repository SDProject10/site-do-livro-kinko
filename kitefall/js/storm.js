// The Storm line: Kite's cables carry lightning. Four powers on cooldowns, and Stormheart when enough charge is stored.
import * as THREE from '../vendor/three.module.min.js';
import { U, NOISE } from './gfx.js';
import { clip } from './moves.js';
import { POSE } from './rig.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a), MINT = 0x8dffd2;
export const POWERS = {
  p1: { name: 'Thunderclap', cd: 9 }, p2: { name: 'Live wire', cd: 6 }, p3: { name: 'Skyfall', cd: 13 }, p4: { name: 'Reel in', cd: 14 }, surge: { name: 'Stormheart', cd: 0 },
};

/* ---------- lightning: jagged ribbons that always face the camera ---------- */
class Arcs {
  constructor(scene, n = 40) {
    const N = 18, p = [], s = [], I = []; for (let k = 0; k <= N; k++) { p.push(k / N, 0, 0, k / N, 0, 0); s.push(-1, 1); if (k < N) I.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(I);
    const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float s;uniform vec3 a,b;uniform float uTime,seed,w,jag;varying float vs,vt;\n${NOISE}
        vec3 at(float t){vec3 d=b-a;float L=length(d),i=floor(t*18.+.5),q=floor(uTime*22.)+seed*31.;vec3 j=h33(vec3(i*1.7+seed*9.,q,seed*57.+i))-.5;vec3 k=h33(vec3(floor(i/5.),q+3.,seed*23.))-.5;return a+d*t+(j*.16+k*.2)*jag*min(L,9.)*sin(t*3.1416);}
        void main(){float t=position.x;vec3 p=at(t),n=at(min(1.,t+.056))-at(max(0.,t-.056));vec3 e=cross(n,cameraPosition-p);float l=length(e);e=l>1e-5?e/l:vec3(0,1,0);float ds=length(cameraPosition-p);p+=e*s*max(w,ds*.006);vs=s;vt=t;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float life,seed,uTime;varying float vs,vt;void main(){float d=abs(vs),core=smoothstep(.2,.05,d),halo=pow(max(0.,1.-d),2.6);float f=.75+.25*sin(uTime*70.+seed*40.);gl_FragColor=vec4((vec3(1.,1.,1.)*core*3.4+vec3(.16,1.,.66)*halo*1.15)*life*f,1.);}` });
    this.l = Array.from({ length: n }, () => { const m = new THREE.Mesh(g, mat.clone()); m.material.uniforms = { uTime: U.uTime, a: { value: V() }, b: { value: V() }, seed: { value: 0 }, w: { value: 0.2 }, jag: { value: 1 }, life: { value: 0 } }; m.frustumCulled = false; m.visible = false; m.renderOrder = 8; scene.add(m); return { m, u: m.material.uniforms, t: 0, max: 1 }; });
  }
  fire(a, b, { life = 0.32, w = 0.16, jag = 1 } = {}) { const l = this.l.find(q => q.t <= 0) || this.l.reduce((x, y) => (x.t < y.t ? x : y)); l.t = l.max = life; l.A = a; l.B = b; l.u.seed.value = Math.random(); l.u.w.value = w; l.u.jag.value = jag; l.m.visible = true; this.place(l); return l; }
  place(l) { typeof l.A === 'function' ? l.A(l.u.a.value) : l.u.a.value.copy(l.A); typeof l.B === 'function' ? l.B(l.u.b.value) : l.u.b.value.copy(l.B); l.u.life.value = Math.max(0, l.t / l.max); }
  update(dt) { for (const l of this.l) if (l.t > 0) { l.t -= dt; this.place(l); if (l.t <= 0) l.m.visible = false; } }
}

export class Storm {
  constructor(c) { this.c = c; this.arcs = new Arcs(c.scene); this.cd = { p1: 0, p2: 0, p3: 0, p4: 0 }; this.charge = 0; this.heat = 0; this.tick = 0; }
  get on() { return this.heat > 0; }
  // charge for Stormheart comes from fighting and from good flying
  gain(n) { if (this.on) return; const was = this.charge; this.charge = Math.min(100, this.charge + n); if (was < 100 && this.charge >= 100) { this.c.snd.play('charge'); this.c.pop('Stormheart ready'); } }
  spark(p, n = 24, s = 9) { this.c.fx.burst(p, n, s, { c: MINT, k: 3.2, life: 0.35, size: 0.1 }); }
  hand(h) { return o => this.c.hero.hand(h, o); }
  body(e) { return o => o.set(e.p.x, e.p.y + (e.node ? 0 : 1.15 * e.k.scale), e.p.z); }
  // hit one target with lightning: it takes damage and stands stunned
  shock(e, d, from, o = {}) { if (!e.alive) return false; e.hurt(d * this.c.dmg * (this.on ? 1.5 : 1), from, { push: 2, heavy: true, ...o }); if (e.f) { e.f.u.storm.value = 1; if (e.alive && e.st === 'stag') { e.stun = e.k.heavy ? 1.3 : 2.3; e.set('shock'); } else e.stun = 1.6; } this.spark(e.chest, 14, 7); const c = this.c; c.combo++; c.comboT = 3.4; c.best = Math.max(c.best, c.combo); return true; }
  // jump from target to target
  chain(first, d, hops, reach) { const c = this.c, done = new Set([first]); let at = first; for (let i = 0; i < hops; i++) { const o = at.chest, n = c.targets().filter(e => !e.node && !done.has(e) && e.chest.distanceTo(o) < reach).sort((x, y) => x.chest.distanceTo(o) - y.chest.distanceTo(o))[0]; if (!n) break; done.add(n); this.arcs.fire(this.body(at), this.body(n), { life: 0.5 - i * 0.04 }); this.shock(n, d, o); at = n; } return done.size - 1; }
  burst(p, r) { const n = 9, t = R(0, 6); for (let i = 0; i < n; i++) { const a = t + i / n * 6.283, q = r * R(0.6, 1), e = V(p.x + Math.sin(a) * q, 0, p.z + Math.cos(a) * q); e.y = this.c.city.topAt(e.x, e.z, p.y + 1.5) + 0.1; if (Math.abs(e.y - p.y) > 3) e.y = p.y; this.arcs.fire(V(p.x, p.y + 0.3, p.z), e, { life: R(0.25, 0.5), w: 0.2 }); } this.c.fx.ring(p, r, MINT, 0.55); }
  hold(dur, run, o = {}) { const c = this.c, p = c.pl; c.unlink(); c.act = { storm: true, t: 0, dur, run, pose: POSE.windup, k: 26, ...o }; c.inv = Math.max(c.inv, dur + 0.15); p.set('scripted'); }
  end(vx = 0, vy = 0, vz = 0) { const c = this.c, p = c.pl; c.act = null; p.v.set(vx, vy, vz); p.set(p.p.y - 0.96 <= c.city.topAt(p.p.x, p.p.z, p.p.y) + 0.12 && vy <= 0 ? 'ground' : 'air'); }
  spend(k) { this.cd[k] = POWERS[k].cd * (this.on ? 0.4 : 1); this.c.pop(POWERS[k].name); this.c.bark('Kite', k, null, 0.6); }

  // called while Kite is free to act; true when a power started
  use(inp, dir) {
    const c = this.c, p = c.pl; if (inp.surgeP) { if (this.charge >= 100 && !this.on) { this.ignite(); } else if (!this.on) c.pop(`Stormheart ${Math.floor(this.charge)}%`); }
    if (p.locked > 0 || p.state === 'launch') return false;
    for (const k of ['p1', 'p2', 'p3', 'p4']) if (inp[k + 'P']) { if (this.cd[k] > 0) { c.snd.play('ui'); continue; } if (this[k](dir)) { this.spend(k); return true; } }
    return false;
  }
  // Thunderclap: a charged uppercut that throws the target up and jumps to everyone nearby
  p1(dir) {
    const c = this.c, p = c.pl, e = c.pick(13, dir); if (!e || !c.city.clear(p.p, e.chest, 1.2)) { c.pop('No one in reach'); return false; }
    const q = e.chest, d = V(p.p.x - q.x, 0, p.p.z - q.z); if (d.lengthSq() < 0.01) d.set(0, 0, 1); d.normalize(); const from = p.p.clone(), to = V(q.x + d.x * 0.95, e.node ? q.y : e.p.y + 0.95, q.z + d.z * 0.95), hit = 0.4 + from.distanceTo(to) * 0.012; p.yaw = Math.atan2(-d.x, -d.z); p.v.set(0, 0, 0); c.snd.play('charge');
    this.hold(hit + 0.45, (a, dt) => {
      if (a.t < 0.22) { a.pose = clip('upper', 0.05 + a.t * 0.9); if ((a.z = (a.z || 0) - dt) < 0) { a.z = 0.05; this.arcs.fire(this.hand(-1), V(p.p.x + R(-1, 1), p.p.y + R(-0.9, 0.9), p.p.z + R(-1, 1)), { life: 0.12, w: 0.07 }); } }
      else a.pose = clip('upper', Math.min(1.05, 0.467 - (hit - a.t) * (0.217 / (hit - 0.22))) );
      const u = Math.max(0, Math.min(1, (a.t - 0.2) / (hit - 0.2))); if (!a.did) p.p.lerpVectors(from, to, u * u);
      if (a.t >= hit && !a.did) { a.did = true; const at = e.chest; this.shock(e, 60, p.p, { launch: 11, push: 3 }); const n = this.chain(e, 24, 4, 9); this.burst(V(at.x, e.p.y ?? at.y, at.z), 4.5); this.spark(at, 46, 14); c.snd.play('thunder'); c.shake(1); c.stop = 0.12; c.focus = Math.min(100, c.focus + 6 + n * 3); c.score(20 + n * 10); }
      if (a.t > a.dur) this.end();
    }); return true;
  }
  // Live wire: become the current. A straight dash through everyone in the way; also good for getting around
  p2(dir) {
    const c = this.c, p = c.pl, air = p.state !== 'ground', d = dir.clone(); d.y = 0; if (d.lengthSq() < 0.01) d.set(Math.sin(p.yaw), 0, Math.cos(p.yaw)); d.normalize(); if (p.state === 'wall') { const k = d.dot(p.n); if (k < 0) d.addScaledVector(p.n, -k + 0.05); if (d.lengthSq() < 0.05) d.copy(p.n); d.normalize(); }
    const hit = new Set(); let last = p.p.clone(); p.yaw = Math.atan2(d.x, d.z); c.snd.play('zap'); c.snd.play('zip');
    this.hold(0.3, (a, dt) => {
      a.pose = POSE.zip; p.v.set(d.x * 46, air ? 0 : -3, d.z * 46); const was = p.p.clone(); p.moveCollide(dt); this.spark(p.p, 3, 3);
      if (last.distanceToSquared(p.p) > 5) { this.arcs.fire(last.clone(), p.p.clone(), { life: 0.55, w: 0.26, jag: 0.8 }); last.copy(p.p); }
      for (const e of c.targets()) if (!hit.has(e)) { const q = e.chest, sx = p.p.x - was.x, sz = p.p.z - was.z, L = sx * sx + sz * sz || 1, u = Math.max(0, Math.min(1, ((q.x - was.x) * sx + (q.z - was.z) * sz) / L)); if (Math.hypot(was.x + sx * u - q.x, was.z + sz * u - q.z) < 2.3 && Math.abs(q.y - p.p.y) < 2.4) { hit.add(e); this.arcs.fire(p.p.clone(), this.body(e), { life: 0.45 }); this.shock(e, 32, was, { push: 4 }); c.snd.play('hit'); c.stop = 0.03; c.score(12); } }
      if (a.t > a.dur) { c.shake(0.3); air ? this.end(d.x * 21, 4, d.z * 21) : this.end(d.x * 9, 0, d.z * 9); }
    }); c.shake(0.35); return true;
  }
  // Skyfall: up, then straight down with the lightning
  p3() {
    const c = this.c, p = c.pl, high = p.p.y - c.city.topAt(p.p.x, p.p.z, p.p.y) > 5; let ph = high ? 1 : 0, y0 = p.p.y; c.snd.play(high ? 'charge' : 'jump'); p.v.set(0, 0, 0);
    this.hold(4, (a, dt) => {
      if (ph === 0) { a.pose = a.t < 0.16 ? POSE.crouch : clip('leap', a.t); p.v.set(0, 24 - a.t * 46, 0); p.moveCollide(dt); if (a.t > 0.5) { ph = 1; a.t = 0; y0 = p.p.y; c.snd.play('charge'); } return; }
      if (ph === 1) { a.pose = POSE.windup; p.v.set(0, 0, 0); if (!a.sky) { a.sky = true; this.arcs.fire(V(p.p.x + R(-6, 6), p.p.y + 42, p.p.z + R(-6, 6)), this.hand(-1), { life: 0.4, w: 0.42, jag: 1.6 }); } if (a.t > 0.17) { ph = 2; y0 = p.p.y; a.t = 0; } return; }
      if (ph === 2) {
        a.pose = POSE.slam; p.v.set(0, -62, 0); p.moveCollide(dt); this.spark(p.p, 2, 2); const g = c.city.topAt(p.p.x, p.p.z, p.p.y);
        if (p.p.y - 0.96 <= g + 0.15) {
          ph = 3; a.t = 0; const at = V(p.p.x, g, p.p.z), r = 7 + Math.min(5, (y0 - p.p.y) * 0.08); let n = 0; for (const e of c.targets()) { const D = Math.hypot(e.chest.x - at.x, e.chest.z - at.z); if (D < r && Math.abs(e.chest.y - at.y) < (e.node ? 9 : 3.5)) { n++; this.shock(e, 48 - D * 2, at, { launch: e.k.heavy ? 0 : 7 - D * 0.4, push: 7 }); this.arcs.fire(V(at.x, at.y + 0.6, at.z), this.body(e), { life: 0.5 }); } }
          this.arcs.fire(V(at.x + R(-4, 4), at.y + 46, at.z + R(-4, 4)), at, { life: 0.45, w: 0.55, jag: 1.6 }); this.burst(at, r); c.fx.dust(at, 26, 9); this.spark(V(at.x, at.y + 0.4, at.z), 60, 16); c.snd.play('thunder'); c.snd.play('stomp'); c.shake(1.4); c.stop = 0.1; if (n) c.score(18 * n);
        } else if (a.t > 3.6) this.end(0, -40, 0); return; }
      a.pose = POSE.crouch; a.k = 34; p.v.set(0, 0, 0); if (a.t > 0.36) this.end();
    }); return true;
  }
  // Reel in: a cable to everyone around, one pull, one shock
  p4(dir) {
    const c = this.c, p = c.pl, L = c.list.filter(e => e.alive && e.st !== 'hang' && !['reel', 'pinned', 'tied'].includes(e.st) && e.p.distanceTo(p.p) < 20 && Math.abs(e.p.y + 0.95 - p.p.y) < 6 && c.city.clear(p.p, e.chest, 1.2)).sort((a, b) => a.p.distanceTo(p.p) - b.p.distanceTo(p.p)).slice(0, 7); if (!L.length) { c.pop('No one in reach'); return false; }
    const f = V(); L.forEach(e => f.add(e.p)); f.multiplyScalar(1 / L.length).sub(p.p); f.y = 0; if (f.lengthSq() < 1) f.copy(dir); f.normalize(); p.yaw = Math.atan2(f.x, f.z); p.v.set(0, 0, 0); const mid = V(p.p.x + f.x * 2.6, p.p.y - 0.95, p.p.z + f.z * 2.6);
    c.snd.play('line'); L.forEach((e, i) => { const h = i % 2 ? 1 : -1; c.lines.fire(this.hand(h), o => this.body(e)(o), { life: 0.75 }); this.arcs.fire(this.hand(h), this.body(e), { life: 0.75, w: 0.1, jag: 0.35 }); });
    this.hold(0.85, a => {
      a.pose = a.t < 0.24 ? POSE.gather : POSE.pull; if (a.t > 0.24 && !a.did) { a.did = true; c.snd.play('zip'); c.shake(0.4); L.forEach((e, i) => { if (!e.alive || e.k.heavy) return; const q = i / L.length * 6.283; e.pullTo = V(mid.x + Math.sin(q) * 0.75, mid.y, mid.z + Math.cos(q) * 0.75); c.release(e); e.set('yank'); e.f.u.storm.value = 1; }); }
      if (a.t > 0.66 && !a.two) { a.two = true; const at = V(mid.x, mid.y + 1.1, mid.z); let n = 0; for (const e of L) if (e.alive) { n++; if (e.k.heavy) this.arcs.fire(at.clone(), this.body(e), { life: 0.4 }); this.shock(e, 20, p.p, { push: 0.5 }); } this.burst(mid, 3.6); this.spark(at, 40, 10); c.snd.play('thunder'); c.shake(0.7); c.stop = 0.08; c.score(10 * n); }
      if (a.t > a.dur) this.end();
    }); return true;
  }
  // Stormheart: a kite of lightning opens behind him; for a while every blow arcs and wounds close
  ignite() {
    const c = this.c, p = c.pl; this.charge = 0; this.heat = 14; for (const k in this.cd) this.cd[k] = 0; c.slow = Math.max(c.slow, 0.5); c.inv = Math.max(c.inv, 0.8); c.snd.play('surge'); c.bark('Kite', 'surge'); c.shake(1); const y = p.yaw, sx = Math.cos(y), sz = -Math.sin(y), P = (r, u) => o => o.set(p.p.x + sx * r - Math.sin(y) * 0.6, p.p.y + u, p.p.z + sz * r - Math.cos(y) * 0.6);
    for (const [a, b] of [[P(0, 3.1), P(1.7, 1.1)], [P(1.7, 1.1), P(0, -0.9)], [P(0, -0.9), P(-1.7, 1.1)], [P(-1.7, 1.1), P(0, 3.1)], [P(0, 3.1), P(0, -0.9)], [P(-1.7, 1.1), P(1.7, 1.1)]]) this.arcs.fire(a, b, { life: 1, w: 0.2, jag: 0.3 });
    this.arcs.fire(V(p.p.x + 5, p.p.y + 48, p.p.z - 4), P(0, 3.1), { life: 0.6, w: 0.5, jag: 1.6 }); const g = V(p.p.x, p.p.y - 0.95, p.p.z); c.fx.ring(g, 11, MINT, 0.7); this.spark(p.p, 70, 15); c.onStorm?.(); for (const e of c.targets()) if (!e.node && e.p.distanceTo(p.p) < 10) this.shock(e, 15, p.p, { push: 7 });
  }
  // every ordinary blow landed during Stormheart
  onHit(e) { this.gain(4.5); if (this.on) this.chain(e, 12, 2, 8); }
  update(dt) {
    const c = this.c, p = c.pl, h = c.hero; this.arcs.update(dt); for (const k in this.cd) this.cd[k] = Math.max(0, this.cd[k] - dt * (this.on ? 2 : 1));
    if (p.speed > 24 && (p.state === 'swing' || p.state === 'air')) this.gain(dt * 1.3);
    if (this.on) {
      this.heat -= dt; if (!c.downed) c.hp = Math.min(c.maxHp, c.hp + dt * 6); if ((this.tick -= dt) < 0) { this.tick = R(0.06, 0.16); const s = Math.random() < 0.5 ? 1 : -1, g = c.city.topAt(p.p.x, p.p.z, p.p.y); const e = V(p.p.x + R(-1.5, 1.5), p.p.y + R(-0.95, 1.3), p.p.z + R(-1.5, 1.5)); if (p.p.y - g < 1.6) e.y = g + 0.05; this.arcs.fire(this.hand(s), e, { life: 0.16, w: 0.06 }); }
      if (this.heat <= 0) { this.heat = 0; c.snd.play('release'); this.spark(p.p, 20, 5); }
    }
    const u = h.u.storm, busy = c.act?.storm ? 0.8 : 0; u.value += ((this.on ? 0.75 : busy) - u.value) * Math.min(1, dt * 9);
  }
  reset() { this.heat = 0; }
}
