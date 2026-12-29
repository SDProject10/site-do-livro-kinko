// Players: rigid Blender parts moved by code. The racket goes where shared Moves says, and two-bone arms follow it. The same body
// serves the bots (whole) and you (arms and legs only).
import { THREE, v3, clamp, rgb, model, faceTexture } from './assets.js';
import { std, scene } from './world.js';
import { Moves, Racket } from './shared.js';
const EYE = 1.62, X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1), qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
let parts = null; const shapes = {};
export async function loadPeople() { const p = await model('player'); parts = {}; for (const m of p.meshes) (parts[m.name] ||= []).push(m); for (const s of ['round', 'teardrop', 'diamond']) shapes[s] = await model('racket_' + s); }

export function makeRacket(b) {
  const g = new THREE.Group(), c = id => rgb(Racket.colours[id] || Racket.colours.ink), shine = { matt: [.62, 0], gloss: [.18, 0], metal: [.28, .75] }[b.finish];
  const mats = { face: std('#fff', { map: faceTexture(b), roughness: shine[0], metalness: shine[1] * .5 }), core: std('#efeee8'), frame: std(c(b.colour).multiplyScalar(.82), { roughness: shine[0], metalness: shine[1] }), guard: std(c(b.guard === 'same' ? b.colour : b.guard), { roughness: .35, metalness: b.guard === 'gold' ? .8 : 0 }), grip: std(c(b.overgrip), { roughness: .9 }), cord: std(c(b.cord), { roughness: .9 }) };
  for (const p of shapes[b.shape].meshes) { const o = new THREE.Mesh(p.geometry, mats[p.material]); o.castShadow = true; g.add(o); }
  const k = b.weight === 'heavy' ? 1.1 : b.weight === 'light' ? .92 : 1; g.scale.set(1, 1, k); return g;
}
const SKIN = ['#f1c7a5', '#dba27c', '#b97d58', '#8a5638', '#6b4028', '#eab992'], HAIR = ['#2a1a12', '#5c3a22', '#c29a55', '#15110f', '#8a3f24', '#3a2a20'];
export const LOOKS = [
  { skin: 1, hair: 0, style: 1, cap: false }, { skin: 0, hair: 4, style: 2, cap: false }, { skin: 4, hair: 3, style: 3, cap: false }, { skin: 2, hair: 3, style: 4, cap: false }, { skin: 5, hair: 2, style: 2, cap: true }, { skin: 3, hair: 0, style: 1, cap: true }, { skin: 0, hair: 1, style: 3, cap: false }, { skin: 2, hair: 5, style: 2, cap: false },
];

export class Person {
  constructor(look, team, racket, own) {
    this.own = own; this.group = new THREE.Group(); scene.add(this.group); this.own_ = own;
    const t = team === 1 ? { shirt: '#1c8cc7', trim: '#f6f7f8', shorts: '#14263f', sole: '#d8ff3e' } : { shirt: '#e4572e', trim: '#fff1dc', shorts: '#3a1f2b', sole: '#f2b544' };
    const mats = { skin: std(SKIN[look.skin], { roughness: .65 }), shirt: std(t.shirt), trim: std(t.trim), shorts: std(t.shorts), sock: std('#f6f7f8'), shoe: std('#f3f4f5', { roughness: .5 }), sole: std(t.sole), hair: std(HAIR[look.hair], { roughness: .8 }), eye: std('#120f0f', { roughness: .15 }), white: std('#fff', { roughness: .3 }), lip: std(new THREE.Color(SKIN[look.skin]).multiplyScalar(.7)) }; this.mats = mats;
    const put = (name, parent) => { const g = new THREE.Group(); for (const p of parts[name]) { const o = new THREE.Mesh(p.geometry, mats[p.material]); o.castShadow = true; o.receiveShadow = !own; g.add(o); } parent.add(g); return g; };
    this.hips = new THREE.Group(); this.torso = new THREE.Group(); this.head = new THREE.Group(); this.group.add(this.hips, this.torso); this.torso.add(this.head); this.head.position.set(0, .565, -.005);
    if (!own) { put('Hips', this.hips); put('Torso', this.torso); put('Head', this.head); put(look.cap ? 'Cap' : 'Hair' + look.style, this.head); if (look.cap && look.style === 2) put('Hair2', this.head).scale.setScalar(.97); }
    this.arms = [1, -1].map(s => ({ s, up: put('UpperArm', this.group), low: put('Forearm', this.group), hand: put(s === 1 ? 'Grip' : 'Open', this.group) }));
    this.legs = [1, -1].map(s => ({ s, thigh: put('Thigh', this.group), shin: put('Shin', this.group), shoe: put('Shoe', this.group) }));
    this.racket = new THREE.Group(); this.group.add(this.racket); this.setRacket(racket);
    this.at = v3(); this.q = new THREE.Quaternion(); this.phase = 0; this.pace = 0; this.last = null; this.time = 9; this.length = 1; this.plan = null; this.twist = 0; this.crouch = .2; this.off = v3(-.2, 1, -.4); this.yaw = 0; this.fresh = true; this.stepped = 0;
  }
  setRacket(b) { this.racket.clear(); this.racket.add(makeRacket(b)); }
  swing(name, time, at, side) { this.time = 0; this.length = Math.max(.05, time); this.plan = { name, at: v3(at.x, at.y, at.z), side: side < 0 ? -1 : 1 }; }
  whiff(side) { this.swing('forehand', .1, this.group.position.clone().add(v3(.7 * side, 1, -.5).applyAxisAngle(Y, this.yaw)), 1); }
  // pos: feet. yaw: where the chest points. prep: 0..1 held button and its shot. ball: what the head follows.
  update(dt, pos, yaw, hand, prep, ball) {
    const before = this.last || pos, moved = v3(pos.x - before.x, 0, pos.z - before.z), far = moved.length(); this.last = v3(pos.x, 0, pos.z); if (far > 1) { this.fresh = true; this.phase = 0; }
    const speed = far > 1 ? 0 : far / Math.max(dt, .001); this.pace += (clamp(speed / 4.5, 0, 1) - this.pace) * Math.min(1, dt * 12); this.yaw = yaw; this.time += dt;
    const local = moved.clone().applyAxisAngle(Y, -yaw), forward = -local.z; const was = Math.floor(this.phase / Math.PI); this.phase += far > 1 ? 0 : far * 3.9 * (forward < -far * .5 ? -1 : 1); this.stepped = Math.floor(this.phase / Math.PI) !== was && speed > 1 ? speed : 0;
    this.group.position.set(pos.x, 0, pos.z); this.group.rotation.y = yaw; this.clock = (this.clock || 0) + dt;
    // the pose from the shared move list
    let p, quick = 16, plan = this.plan, end = plan ? this.length + Moves.list[plan.name].follow + .3 : 0;
    const side = (plan?.side ?? 1);
    if (plan && this.time < end) {
      const f = Moves.list[plan.name].follow, u = this.time < this.length ? this.time / this.length : this.time < this.length + f ? 1 + (this.time - this.length) / f : 2 + (this.time - this.length - f) / .3, b = plan.at.clone().sub(v3(pos.x, EYE, pos.z)).applyAxisAngle(Y, -yaw);
      p = Moves.swing(plan.name, side, u, { x: b.x * hand, y: b.y, z: b.z }); quick = 60;
    } else { this.plan = null; p = prep && prep.amount > 0 ? Moves.prepare(prep.name, prep.side, clamp(prep.amount * 1.7, 0, 1), this.clock) : Moves.ready(this.clock); }
    const k = this.fresh ? 1 : 1 - Math.exp(-dt * quick), at = v3(p.at.x * hand, EYE + p.at.y + p.jump * .4, p.at.z), look = v3(p.look.x * hand, p.look.y, p.look.z).negate().normalize(), tip = v3(p.tip.x * hand, p.tip.y, p.tip.z); tip.addScaledVector(look, -tip.dot(look)).normalize();
    qa.setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3().crossVectors(tip, look), tip, look)); this.at.lerp(at, k); this.q.slerp(qa, k); this.racket.position.copy(this.at); this.racket.quaternion.copy(this.q);
    const sm = this.fresh ? 1 : 1 - Math.exp(-dt * 14); this.twist += (-p.twist * hand - this.twist) * sm; this.crouch += (p.crouch - this.crouch) * sm; this.lean = (this.lean || 0) + (p.lean - (this.lean || 0)) * sm; this.jump = (this.jump || 0) + (p.jump - (this.jump || 0)) * sm;
    // legs: hips drop until the lower foot stands on the floor
    const [h1, k1, h2, k2, bob] = Moves.legs(this.phase, this.pace, this.crouch), drop = (h, n) => .42 * Math.cos(h) + .42 * Math.cos(h - n), high = Math.max(drop(h1, k1), drop(h2, k2)) + .076 + bob * .5 + this.jump, turn = far > .0005 && far < 1 ? Math.atan2(-local.x, Math.abs(local.z) + .02) * (forward < 0 ? -1 : 1) : 0;
    this.legTurn = (this.legTurn || 0) + (clamp(turn, -1.1, 1.1) * this.pace - (this.legTurn || 0)) * Math.min(1, dt * 9);
    this.hips.position.set(0, high, .02); this.hips.rotation.set(0, this.legTurn * .6 + this.twist * .25, 0);
    // the trunk leans towards a ball that is out of reach
    const grip = v3(0, -.285, 0).applyQuaternion(this.q).add(this.at), away = v3(grip.x, 0, grip.z), gap = Math.max(0, away.length() - .5), lx = away.x * gap * .55, lz = away.z * gap * .55;
    this.torso.position.set(lx * .35, high + .035, .02 + lz * .35); this.torso.rotation.set(-this.lean * .8 + lz * .55, this.twist * .8, -lx * .75, 'YXZ'); this.torso.updateMatrix();
    if (!this.own && ball) { const e = v3(0, .6, 0).applyMatrix4(this.torso.matrix), d = v3(ball.x, ball.y, ball.z).sub(this.group.position).applyAxisAngle(Y, -yaw).sub(e), hy = clamp(Math.atan2(-d.x, -d.z), -1.3, 1.3), hp = clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -.6, .8); this.hy = (this.hy || 0) + (hy - (this.hy || 0)) * Math.min(1, dt * 10); qa.setFromEuler(new THREE.Euler(hp, this.hy, 0, 'YXZ')); this.head.quaternion.copy(this.torso.quaternion).invert().multiply(qa); }
    // arms
    const wrist = v3(.046 * hand, -.285 - .052, .062).applyQuaternion(this.q).add(this.at), throat = v3(-.03 * hand, -.19, .035).applyQuaternion(this.q).add(this.at);
    const shoulder = s => v3(.205 * s, .425, 0).applyMatrix4(this.torso.matrix); let free;
    if (p.off === 'throat') free = throat; else { const f = shoulder(-hand); if (p.off === 'point' && ball) { const d = v3(ball.x, ball.y, ball.z).sub(this.group.position).applyAxisAngle(Y, -yaw).sub(f).normalize(); d.y = Math.max(d.y, .1); free = f.addScaledVector(d.normalize(), .5); } else free = f.add(v3(-.34 * hand, -.2, -.22)); }
    this.off.lerp(free, this.fresh ? 1 : 1 - Math.exp(-dt * 13)); if (p.off === 'throat' && this.off.distanceTo(throat) < .08) this.off.copy(throat);
    for (const a of this.arms) {
      const s = a.s * hand, from = shoulder(s), to = a.s === 1 ? wrist : this.off, d = to.clone().sub(from), l = Math.max(d.length(), .05), stretch = Math.max(1, l / .515), up = .28 * stretch, low = .25 * stretch, c = clamp((up * up + l * l - low * low) / (2 * up * l), -1, 1), n = d.clone().divideScalar(l);
      const pole = v3(.55 * s, -1, .55); pole.addScaledVector(n, -pole.dot(n)).normalize(); const elbow = from.clone().addScaledVector(n, up * c).addScaledVector(pole, up * Math.sqrt(1 - c * c));
      limb(a.up, from, elbow, stretch, pole); limb(a.low, elbow, to, stretch, pole);
      if (a.s === 1) { a.hand.position.copy(this.at).add(v3(0, -.285, 0).applyQuaternion(this.q)); a.hand.quaternion.copy(this.q); a.hand.scale.x = hand; } else { limb(a.hand, to, p.off === 'throat' ? to.clone().add(v3(.08 * hand, .02, -.05).applyQuaternion(this.q)) : to.clone().addScaledVector(to.clone().sub(elbow).normalize(), .1), 1, pole); a.hand.scale.x = hand; }
    }
    // feet
    const base = v3(0, high, .02), spread = .1 + this.crouch * .13;
    this.legs.forEach((g, i) => { const h = i ? h2 : h1, n = i ? k2 : k1, out = g.s * spread, r = (a, y) => v3(0, -y, 0).applyAxisAngle(X, a).applyAxisAngle(Y, this.legTurn), hip = base.clone().add(v3(g.s * .085, -.05, 0).applyAxisAngle(Y, this.legTurn * .6)), knee = hip.clone().add(r(h, .42)).add(v3(out * .5, 0, 0)), foot = knee.clone().add(r(h - n, .42)).add(v3(out * .5, 0, 0)); if (foot.y < .078) foot.y = .078; limb(g.thigh, hip, knee, 1, Z); limb(g.shin, knee, foot, 1, Z); g.shoe.position.copy(foot); const lift = clamp((foot.y - .09) * 2.2, 0, .9); g.shoe.rotation.set(-lift, this.legTurn - g.s * .12, 0, 'YXZ'); g.shoe.scale.x = g.s; });
    this.fresh = false;
  }
  show(on) { this.group.visible = on; }
  remove() { scene.remove(this.group); this.group.traverse(o => { if (o.isMesh) o.material.map?.dispose(), o.material.dispose(); }); }
}
const B = new THREE.Matrix4(); function limb(o, from, to, stretch, back) { // hangs from `from` towards `to`; `back` is where its rear faces
  const y = from.clone().sub(to).normalize(), z = back.clone().addScaledVector(y, -back.dot(y)); if (z.lengthSq() < 1e-6) z.set(1, 0, 0); z.normalize(); o.position.copy(from); o.quaternion.setFromRotationMatrix(B.makeBasis(v3().crossVectors(y, z), y, z)); o.scale.set(1, stretch, 1);
}
