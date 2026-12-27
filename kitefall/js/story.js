// Port Solace's day: the story, street crime, line races and lost kites.
import * as THREE from '../vendor/three.module.min.js';
import { G, EXT, roadX, roadZ, rng } from './citydata.js';
import { std } from './gfx.js';
import { Gantry } from './combat.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a, b) => a + Math.random() * (b - a);

export const CHAPTERS = [
  { name: 'First light', text: 'Stretch the cables, then see who is on the Okra roof.' },
  { name: 'Loose cargo', text: 'A stolen courier drone is loose over midtown.' },
  { name: 'Three quiet towers', text: 'The Magpies have jammed the harbour radio.' },
  { name: 'The Gantry', text: 'Something very large is awake in the foundry yard.' },
];
const glow = (c, k = 2.5, op = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), transparent: op < 1, opacity: op, depthWrite: op >= 1, side: THREE.DoubleSide });

export class Story {
  constructor(o) {
    Object.assign(this, o); this.step = null; this.q = []; this.marks = []; this.time = 0; this.crimeT = 25; this.busy = null;
    const d = new THREE.Shape(); d.moveTo(0, 0.62); d.lineTo(0.42, 0.08); d.lineTo(0, -0.72); d.lineTo(-0.42, 0.08); d.closePath(); const kg = new THREE.ShapeGeometry(d);
    const r = rng(31); this.kites = []; const P = this.city.perches; let guard = 0;
    while (this.kites.length < 30 && guard++ < 4000) { const q = P[(r() * P.length) | 0]; if (q.y < 22 || this.kites.some(k => Math.hypot(k.x - q.x, k.z - q.z) < 130)) continue; const i = this.kites.length, m = new THREE.Mesh(kg, glow([0xff9a3c, 0xff5a3a, 0x5fd6c4][i % 3], 1.5)); m.position.set(q.x, q.y + 1.5, q.z); this.scene.add(m); m.visible = !this.save.kites.includes(i); this.kites.push({ x: q.x, y: q.y + 1.5, z: q.z, m, i }); }
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 260, 16, 1, true).translate(0, 130, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(0xffa040) } }, vertexShader: 'varying float y;void main(){y=position.y/260.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;varying float y;void main(){gl_FragColor=vec4(c*pow(1.-y,2.5)*.55,1.);}' })); this.beam.visible = false; this.beam.frustumCulled = false; this.scene.add(this.beam);
    this.races = [[5, 9, 0], [9, 5, 1], [2, 6, 2], [8, 11, 3]].map(([i, j, s]) => this.makeRace(i, j, s)); this.ringG = new THREE.TorusGeometry(6, 0.22, 10, 48);
    // courier drone
    const g = new THREE.Group(), b = std({ color: 0xd9d2c0, roughness: 0.4 }); g.add(new THREE.Mesh(new THREE.CapsuleGeometry(0.5, 0.9, 4, 12).rotateX(Math.PI / 2), b)); for (const [x, z] of [[1, 0.8], [-1, 0.8], [1, -0.8], [-1, -0.8]]) { const a = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 6, 18).rotateX(Math.PI / 2), b); a.position.set(x, 0.1, z); g.add(a); } const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), glow(0xff4a30, 6)); l.position.set(0, 0.1, -1.05); g.add(l); const crate = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.6, 0.9), std({ color: 0x8a5a34 })); crate.position.y = -0.8; g.add(crate); g.traverse(m => { m.castShadow = true; }); g.visible = false; this.scene.add(g); this.drone = g;
  }
  makeRace(i, j, s) {
    const r = rng(100 + s), pts = []; let d = [[0, 1], [1, 0], [0, -1], [-1, 0]][s], y = 30;
    for (let k = 0; k < 7; k++) { let n = 0; while (n++ < 12) { const a = i + d[0], b = j + d[1]; if (a > 0 && b > 0 && a < G.cols && b < G.rows) break; d = [d[1], -d[0]]; } const ni = i + d[0], nj = j + d[1]; for (let q = 1; q <= 2; q++) { y = Math.max(16, Math.min(58, y + (r() - 0.5) * 26)); pts.push({ x: roadX(i) + (roadX(ni) - roadX(i)) * (q / 2), y, z: roadZ(j) + (roadZ(nj) - roadZ(j)) * (q / 2), yaw: Math.atan2(d[0], d[1]) }); } i = ni; j = nj; if (r() < 0.6) d = r() < 0.5 ? [d[1], -d[0]] : [-d[1], d[0]]; }
    let L = 0; for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].y - pts[k - 1].y, pts[k].z - pts[k - 1].z);
    const start = this.city.perchesNear(pts[0].x, pts[0].z, 60).filter(p => p.y > 18).sort((a, b) => Math.hypot(a.x - pts[0].x, a.z - pts[0].z) - Math.hypot(b.x - pts[0].x, b.z - pts[0].z))[0] || pts[0];
    return { pts, L, start: { ...start }, id: s, name: ['Lamplighter run', 'Ferry bell sprint', 'Brick canyon dash', 'Garden loop'][s], t: [L / 30, L / 24, L / 17] };
  }
  roof(x, z, a, b, ex = []) { let best = null, s = 1e9; for (const r of this.city.roofs) { const q = r.b; if (!r.last || r.bare || q.y1 < a || q.y1 > b) continue; const w = q.x1 - q.x0, d = q.z1 - q.z0; if (w < 17 || d < 15) continue; const cx = (q.x0 + q.x1) / 2, cz = (q.z0 + q.z1) / 2, k = Math.hypot(cx - x, cz - z) - Math.min(w, d) * 2; if (k < s && !ex.some(e => Math.hypot(e.x - cx, e.z - cz) < 60)) { s = k; best = { x: cx, y: q.y1, z: cz, w, d }; } } return best; }
  squad(at, kinds) { kinds.forEach((k, i) => { const a = (i / kinds.length) * 6.28 + 0.4, r = Math.min(5.5, (at.w ? Math.min(at.w, at.d) / 2 : 9) - 2.5) * (0.6 + 0.4 * (i % 2)); this.c.spawn(k, at.x + Math.sin(a) * r, at.z + Math.cos(a) * r, this.city.topAt(at.x + Math.sin(a) * r, at.z + Math.cos(a) * r)); }); }

  run(list, name) { this.q = list.slice(); this.busy = name; this.next(); }
  next() { const s = this.step = this.q.shift() || null; if (s) { s.t = 0; this.ui.goal(s.text, s.hint); s.start?.call(this, s); } else { this.busy = null; this.ui.goal(''); } }
  abort() { this.q = []; this.step?.stop?.call(this, this.step); this.step = null; this.busy = null; this.c.clear(); this.drone.visible = false; this.killRings(); this.ui.goal(''); this.ui.timer(''); }
  say(t, who = 'Odile') { this.ui.say(t, who); }

  /* step makers */
  do(text, hint, ev, n = 1, line) { return { text, hint, start() { if (line) this.say(line); }, on(s, e) { if (ev(e)) { s.n = (s.n || 0) + 1; if (n > 1) this.ui.goal(`${text} (${Math.min(n, s.n)}/${n})`, hint); if (s.n >= n) { this.snd.play('ring'); this.next(); } } } }; }
  go(at, text, r = 9, line) { return { text, at, start() { if (line) this.say(line); }, tick(s) { const p = this.pl.p; if (Math.hypot(p.x - at.x, p.z - at.z) < r && Math.abs(p.y - at.y) < 7) { this.snd.play('ring'); this.next(); } } }; }
  fight(at, kinds, text, line) { return { text, at, fight: true, start(s) { this.squad(at, kinds); s.list = this.c.list.slice(-kinds.length); if (line) this.say(line); }, tick(s) { const left = s.list.filter(e => e.alive).length; if (left !== s.left) { s.left = left; this.ui.goal(text, `${left} left`); } if (!left) this.next(); } }; }

  chapter(n) {
    this.abort(); const p = this.pl; this.ui.banner(CHAPTERS[n].name, `Chapter ${n + 1}`); const fin = { text: '', start() { this.save.ch = Math.max(this.save.ch, n + 1); this.xp(400); this.snd.play('done'); this.ui.banner(n === 3 ? 'Port Solace sleeps easy' : 'Chapter complete', '+400 xp'); this.persist(); this.next(); if (n === 3) this.say('That is the harbour quiet again. Go on, enjoy the wind. You have earned it.'); } };
    if (n === 0) { const at = this.roof(p.p.x + 120, p.p.z + 120, 20, 70); this.run([
      this.do('Leap off and swing', 'Hold {swing} in the air', e => e.type === 'attach', 3, 'Morning, Kite. Cables are rewound and the wind is behind you. Off you go.'),
      this.do('Let go on the upswing for a boost', 'Release {swing} as you rise past the bottom', e => e.type === 'release' && e.perfect, 2, 'Let go while you are still climbing. That is where the speed lives.'),
      this.do('Zip forward', 'Tap {jump} in mid-air', e => e.type === 'zip', 2), this.do('Launch from a rooftop point', 'Look at a marked ledge and press {launch}, then {jump} as you land', e => e.type === 'launch', 1, 'See the ledges light up? Pull yourself in, and kick off the moment you touch.'),
      this.do('Dive for speed', 'Hold {dive} while falling, then {swing}', e => e.type === 'dived', 1), this.go(at, 'Reach the roof', 11, 'Now then. Three Magpies are picking a lock two streets over.'), this.fight(at, ['thug', 'thug', 'striker'], 'Stop the Magpies', 'Hook a Magpie with {link}, then aim at another one, a wall or an air unit and press {link} again.'), fin], 'ch'); }
    if (n === 1) this.run([this.go(this.roof(190, 40, 45, 150), 'Get above midtown', 12, 'A courier drone has gone astray with the hospital post aboard. Get up high.'), this.chase(), this.fight(this.roof(190, 120, 20, 90), ['striker', 'gunner', 'thug', 'gunner'], 'Clear the thieves\u2019 roof', 'Got it. Their controller is on this roof, and he brought friends. Two have rifles.'), fin], 'ch');
    if (n === 2) { const ex = [], L = [], T = [['thug', 'gunner', 'striker', 'thug'], ['bruiser', 'gunner', 'striker'], ['bruiser', 'thug', 'striker', 'gunner', 'striker']], S = ['Three jammers, three towers. Start with the nearest.', 'One down. The next lot have hired a big fellow.', 'Last one. They know you are coming.'];[[-320, 60], [-60, -120], [210, 200]].forEach(([x, z], i) => { const a = this.roof(x, z, 28, 130, ex); ex.push(a); L.push(this.go(a, `Reach jammer ${i + 1} of 3`, 12, S[i]), this.fight(a, T[i], 'Shut down the jammer crew')); }); this.run([...L, fin], 'ch'); }
    if (n === 3) { const Y = this.city.yard; this.run([this.go({ x: Y.x, y: 1, z: Y.z }, 'Go to the foundry yard', 30, 'That was not thunder. They have woken the old Gantry in the foundry yard.'), { text: 'Break the four glowing couplings', hint: 'Get close and press {strike} to cable in', at: { x: Y.x, y: 9, z: Y.z }, start() { this.c.boss = new Gantry(this.c, Y.x, Y.z + 6); this.say('Swing in close and hit the couplings on its flanks. Mind the feet.'); this.ui.boss('The Gantry'); }, tick(s) { const b = this.c.boss; if (!b) return; const tot = b.nodes.reduce((a, q) => a + q.max, 0), hp = b.nodes.reduce((a, q) => a + Math.max(0, q.hp), 0); this.ui.bossHp(hp / tot); if (!b.nodes.slice(0, 4).some(q => q.alive) && !s.c) { s.c = 1; this.ui.goal('Strike the core on its back', 'Use {strike} from above'); } if (!b.alive) { s.e = (s.e || 0) + 1 / 60; if (s.e > 3.4) { this.ui.boss(''); this.c.clear(); this.next(); } } }, stop() { this.ui.boss(''); } }, fin], 'ch'); }
  }
  chase() { return { text: 'Stay close to the drone', start(s) { s.k = 0; const p = this.pl.p; s.i = Math.round(p.x / G.px + G.cols / 2); s.j = Math.round(p.z / G.pz + G.rows / 2); s.i = Math.max(1, Math.min(G.cols - 1, s.i)); s.j = Math.max(1, Math.min(G.rows - 1, s.j)); s.d = [0, -1]; this.drone.visible = true; this.drone.position.set(roadX(s.i), 45, roadZ(s.j)); s.at = this.drone.position; this.say('There! Keep on its tail and your cable will hook it.'); this.pickTurn(s); },
    tick(s, dt) { const D = this.drone.position, p = this.pl.p, d = D.distanceTo(p), sp = d < 16 ? 36 : d < 40 ? 29 : d < 80 ? 19 : 8, to = V(roadX(s.i), s.y, roadZ(s.j)).sub(D), L = to.length(); if (L < 9) this.pickTurn(s); to.divideScalar(L || 1); D.addScaledVector(to, sp * dt); this.drone.rotation.y += Math.atan2(Math.sin(Math.atan2(to.x, to.z) - this.drone.rotation.y), Math.cos(Math.atan2(to.x, to.z) - this.drone.rotation.y)) * dt * 5; this.fx.add(D.x, D.y, D.z, R(-1, 1), R(-1, 1), R(-1, 1), { c: 0xff7040, k: 2, life: 0.7, size: 0.16 }); s.k = Math.max(0, Math.min(1, s.k + dt * (d < 24 ? 0.085 : -0.01))); if (d < 7) s.k += dt * 0.25; this.ui.goal('Stay close to the drone', `Hooked ${Math.round(s.k * 100)}%`); if (s.k >= 1) { this.lines.fire(o => this.hero.hand(1, o), D.clone(), { life: 0.5 }); this.snd.play('line'); this.fx.burst(D, 50, 10, { c: 0xffc070, k: 3, life: 0.6, size: 0.2 }); this.drone.visible = false; this.xp(120); this.next(); } }, stop() { this.drone.visible = false; } }; }
  pickTurn(s) { const o = [s.d, [s.d[1], -s.d[0]], [-s.d[1], s.d[0]]].filter(d => { const a = s.i + d[0], b = s.j + d[1]; return a > 0 && b > 0 && a < G.cols && b < G.rows; }); s.d = Math.random() < 0.6 && o.includes(s.d) ? s.d : o[(Math.random() * o.length) | 0] || [-s.d[0], -s.d[1]]; s.i += s.d[0]; s.j += s.d[1]; s.y = R(24, 55); }
  killRings() { this.rm?.forEach(m => m.removeFromParent()); this.rm = null; }
  race(r) {
    this.abort(); this.run([{ text: r.name, start(s) { s.i = 0; s.time = 0; s.go = 3; this.rm = r.pts.map((q, i) => { const m = new THREE.Mesh(this.ringG, glow(i ? 0xffa040 : 0x6ff0e0, i ? 1.2 : 4, i ? 0.4 : 1)); m.position.set(q.x, q.y, q.z); m.rotation.y = q.yaw; this.scene.add(m); return m; }); s.at = r.pts[0]; },
      tick(s, dt) { s.time += dt; const q = r.pts[s.i], p = this.pl.p; s.at = q; const n = V(Math.sin(q.yaw), 0, Math.cos(q.yaw)), d = V(p.x - q.x, p.y - q.y, p.z - q.z), al = Math.abs(d.dot(n)), rad = Math.sqrt(Math.max(0, d.lengthSq() - al * al)); if (al < 3.2 && rad < 7.6) { this.snd.play('ring'); this.fx.burst(V(q.x, q.y, q.z), 40, 14, { c: 0x90ffe8, k: 3, life: 0.5, size: 0.16 }); this.rm[s.i].visible = false; s.i++; this.pl.v.multiplyScalar(1.06); if (this.rm[s.i]) this.rm[s.i].material = glow(0x6ff0e0, 4); } this.ui.timer(s.time.toFixed(1) + ' s'); this.ui.goal(r.name, `Ring ${Math.min(s.i + 1, r.pts.length)} of ${r.pts.length}. Gold under ${r.t[0].toFixed(0)} s`);
        if (s.i >= r.pts.length) { const k = r.t.findIndex(t => s.time <= t), md = ['Gold', 'Silver', 'Bronze'][k] || 'Finished', old = this.save.races[r.id]; const nb = !old || s.time < old.t; if (nb) this.save.races[r.id] = { t: +s.time.toFixed(2), m: md }; this.ui.banner(md, `${s.time.toFixed(2)} s${nb ? ', a new best' : ''}`); this.xp([200, 130, 80][k] || 40); this.snd.play('done'); this.killRings(); this.ui.timer(''); this.persist(); this.next(); } else if (s.time > r.t[2] * 2.4) { this.ui.banner('Out of time', 'The start point is still open'); this.killRings(); this.ui.timer(''); this.next(); } }, stop() { this.killRings(); this.ui.timer(''); } }], 'race');
  }
  crime() {
    const p = this.pl.p, a = R(0, 6.28), d = R(130, 260), at = this.roof(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d, 14, 80); if (!at) return; const lv = this.level(), sets = [['thug', 'thug', 'striker'], ['gunner', 'thug', 'striker', 'thug'], ['bruiser', 'striker', 'thug'], ['gunner', 'gunner', 'striker', 'bruiser', 'thug']]; const kinds = sets[Math.min(sets.length - 1, (Math.random() * (1.6 + lv * 0.5)) | 0)];
    this.crimeAt = { ...at, kinds, t: 90, label: ['Break-in', 'Rooftop robbery', 'Cable theft', 'Smugglers'][(Math.random() * 4) | 0] }; this.ui.toast(`${this.crimeAt.label} nearby`); this.snd.play('radio');
  }
  level() { return 1 + Math.floor(Math.sqrt(this.save.xp / 220)); }
  xp(n) { const a = this.level(); this.save.xp += n; const b = this.level(); if (b > a) { this.ui.banner(`Level ${b}`, 'More health, harder hits, faster cables'); this.snd.play('done'); } this.apply(); this.persist(); }
  apply() { const l = this.level(); this.c.maxHp = 100 + (l - 1) * 8; this.c.dmg = 1 + (l - 1) * 0.05; this.pl.boost = 1 + Math.min(0.2, (l - 1) * 0.015); }
  event(e) { this.step?.on?.call(this, this.step, e); }

  update(dt, inp) {
    this.time += dt; const p = this.pl.p, M = this.marks; M.length = 0; const s = this.step; if (s) { s.t += dt; s.tick?.call(this, s, dt); }
    if (this.step?.at) M.push({ ...pick(this.step.at), c: '#ffb04a', k: 'goal' });
    let near = null;
    if (!this.busy) {
      if (this.save.ch < 4 && this.hub) { M.push({ ...this.hub, y: this.hub.y + 2, c: '#ffb04a', k: 'story', label: CHAPTERS[this.save.ch].name }); if (dist(p, this.hub) < 7) near = { t: `Start chapter ${this.save.ch + 1}: ${CHAPTERS[this.save.ch].name}`, f: () => this.chapter(this.save.ch) }; }
      for (const r of this.races) { const q = r.start; if (Math.hypot(q.x - p.x, q.z - p.z) < 420) M.push({ x: q.x, y: q.y + 2, z: q.z, c: '#7ff0e0', k: 'race', label: r.name }); if (dist(p, q) < 6) { const b = this.save.races[r.id]; near = { t: `Run ${r.name}${b ? `. Best ${b.t} s` : ''}`, f: () => this.race(r) }; } }
      if (this.crimeAt) { const c = this.crimeAt; c.t -= dt; M.push({ x: c.x, y: c.y + 2, z: c.z, c: '#ff6a4d', k: 'crime', label: c.label }); if (dist(p, c) < 48) { this.crimeAt = null; this.run([this.fight(c, c.kinds, c.label), { text: '', start() { this.xp(140); this.ui.banner('Street cleared', '+140 xp'); this.snd.play('done'); this.next(); } }], 'crime'); } else if (c.t < 0) this.crimeAt = null; } else if ((this.crimeT -= dt) < 0) { this.crimeT = R(35, 70); this.crime(); }
    }
    this.near = near; if (near && inp.okP) near.f();
    for (const k of this.kites) if (k.m.visible) { const d = Math.hypot(k.x - p.x, k.y - p.y, k.z - p.z); if (d < 200) { k.m.rotation.y = this.time * 1.4 + k.i; k.m.position.y = k.y + Math.sin(this.time * 2 + k.i) * 0.2; if (d < 90) M.push({ x: k.x, y: k.y + 1, z: k.z, c: '#ffd9a0', k: 'kite', small: d > 45 }); if (d < 2.6) { k.m.visible = false; this.save.kites.push(k.i); this.snd.play('pick'); this.fx.burst(V(k.x, k.y, k.z), 40, 6, { c: 0xffb050, k: 3, life: 0.8, size: 0.13 }); this.ui.toast(`Lost kite ${this.save.kites.length} of ${this.kites.length}`); this.xp(45); } } }
    const g = M.find(m => m.k === 'goal' || m.k === 'story'); this.beam.visible = !!g && !this.step?.fight && dist(p, g) > 22; if (g) this.beam.position.set(g.x, g.y - 2, g.z);
  }
}
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z), pick = a => ({ x: a.x, y: a.y + 2, z: a.z });
