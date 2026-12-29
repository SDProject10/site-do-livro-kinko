// Browser preview of padel Milestone 1: drawing, controls, camera and sound around the shared physics in sim.js.
import * as THREE from './three.module.min.js';
import { V, Config, Court, Practice, Drills, Swing, CameraMath, clamp } from './sim.js';
const $ = s => document.querySelector(s), C = Config.Court, v3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---- Options, remembered on this device
const options = {
  drill: ['Practice', Drills.map(d => d.label), 0], mode: ['Help', ['Assisted', 'Advanced'], 0], tracking: ['View follows ball', ['Full', 'Soft', 'Off'], 0], fov: ['Field of view', ['70', '80', '90', '100'], 1],
  comfort: ['Darken edges when turning', ['Off', 'On'], 0], dot: ['Steady centre dot', ['Off', 'On'], 0], hand: ['Racket hand', ['Right', 'Left'], 0], sound: ['Sound', ['On', 'Off'], 0],
};
try { const s = JSON.parse(localStorage.padel || '{}'); for (const k in options) if (options[k][1][s[k]]) options[k][2] = s[k]; } catch {}
const get = k => options[k][1][options[k][2]];
$('#rows').innerHTML = Object.entries(options).map(([k, [label, list]]) => `<label for="o-${k}">${label}<select id="o-${k}">${list.map((o, i) => `<option value="${i}">${o}</option>`).join('')}</select></label>`).join('');
function set(k, i) {
  options[k][2] = i; $('#o-' + k).value = i;
  try { localStorage.padel = JSON.stringify(Object.fromEntries(Object.entries(options).map(([n, o]) => [n, o[2]]))); } catch {}
  apply(k);
}

// ---- Scene
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(80, 1, .05, 200);
scene.fog = new THREE.Fog('#bfe0f0', 45, 130);
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });
const mesh = (g, m, cast) => { const o = new THREE.Mesh(g, m); o.castShadow = !!cast; scene.add(o); return o; };
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
{
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(150, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, map: paint(4, 256, g => { const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#3a8fc9'); l.addColorStop(.42, '#9fd3ec'); l.addColorStop(.5, '#e6f3f5'); g.fillStyle = l; g.fillRect(0, 0, 4, 256); }) })));
  scene.add(new THREE.HemisphereLight('#dff1ff', '#a8785c', 1.7));
  const sun = new THREE.DirectionalLight('#fff3dc', 2.9); sun.position.set(9, 20, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 14, bottom: -14, near: 2, far: 45 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .02; scene.add(sun);
  const speck = (a, b) => { const t = paint(256, 256, g => { g.fillStyle = a; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 9000; i++) { g.fillStyle = b[i % b.length]; g.fillRect(Math.random() * 256, Math.random() * 256, 1, 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const out = speck('#c9714f', ['#bd6646', '#d27c5a']); out.repeat.set(40, 40);
  const floor = mesh(new THREE.PlaneGeometry(140, 140), std('#fff', { map: out })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.02; floor.receiveShadow = true;
  const blue = speck('#1f69b5', ['#2874c2', '#1a5fa6', '#2f7cc9']); blue.repeat.set(5, 10);
  const turf = mesh(new THREE.PlaneGeometry(10, 20), std('#fff', { map: blue })); turf.rotation.x = -Math.PI / 2; turf.receiveShadow = true;
  for (const [x0, z0, x1, z1] of Court.lines) { const l = mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), std('#fff')); l.rotation.x = -Math.PI / 2; l.position.set((x0 + x1) / 2, .004, (z0 + z1) / 2); l.receiveShadow = true; }
  // the cage comes from the same list the physics uses
  const wire = paint(64, 64, g => { g.strokeStyle = '#1b2f42'; g.lineWidth = 5; g.strokeRect(0, 0, 64, 64); }); wire.wrapS = wire.wrapT = THREE.RepeatWrapping;
  const shine = paint(256, 256, g => { g.fillStyle = 'rgba(190,230,240,.2)'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,255,255,.17)'; for (const [x, w] of [[40, 46], [110, 14]]) { g.beginPath(); g.moveTo(x + 90, 0); g.lineTo(x + 90 + w, 0); g.lineTo(x + w - 40, 256); g.lineTo(x - 40, 256); g.fill(); } }); shine.wrapS = THREE.RepeatWrapping;
  const bars = [], bar = (x0, y0, z0, x1, y1, z1, w = .06) => bars.push([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.abs(x1 - x0) + w, Math.abs(y1 - y0) + w, Math.abs(z1 - z0) + w]);
  for (const p of Court.panels) {
    const wide = p.max.x - p.min.x > 1, w = wide ? 10 : p.max.z - p.min.z, h = p.max.y - p.min.y, glass = p.surface === 'glass', g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < 4; i++) glass ? uv.setXY(i, uv.getX(i) * w / 2, uv.getY(i)) : uv.setXY(i, uv.getX(i) * w * 8, uv.getY(i) * h * 8);
    const m = mesh(g, glass ? new THREE.MeshBasicMaterial({ map: shine, transparent: true, side: 2, depthWrite: false }) : new THREE.MeshBasicMaterial({ map: wire, transparent: true, opacity: .8, side: 2, depthWrite: false }));
    if (!wide) m.rotation.y = Math.PI / 2;
    const x = wide ? 0 : Math.sign(p.min.x + p.max.x) * 5.006, z = wide ? Math.sign(p.min.z + p.max.z) * 10.006 : (p.min.z + p.max.z) / 2; m.position.set(x, (p.min.y + p.max.y) / 2, z);
    const ox = wide ? 0 : Math.sign(x) * .035, oz = wide ? Math.sign(z) * .035 : 0;
    if (wide) { bar(-5.04, p.max.y, z + oz, 5.04, p.max.y, z + oz); for (let i = -5; i <= 5; i += 2) bar(i, p.min.y, z + oz, i, p.max.y, z + oz, i % 5 ? .035 : .06); }
    else { bar(x + ox, p.max.y, p.min.z, x + ox, p.max.y, p.max.z); bar(x + ox, p.min.y, p.min.z, x + ox, p.max.y, p.min.z, .045); bar(x + ox, p.min.y, p.max.z, x + ox, p.max.y, p.max.z, .045); }
  }
  const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std('#16293c', { roughness: .5 }), bars.length), M = new THREE.Matrix4();
  bars.forEach((b, i) => im.setMatrixAt(i, M.makeScale(b[3], b[4], b[5]).setPosition(b[0], b[1], b[2]))); im.castShadow = true; im.frustumCulled = false; scene.add(im);
  const net = new THREE.MeshBasicMaterial({ map: wire.clone(), transparent: true, side: 2, opacity: .9 }), tape = std('#fff');
  for (const s of [-1, 1]) { // lower in the middle
    const band = (a, b, mat, k) => { const g = new THREE.BufferGeometry(), x = 5 * s, y = [.88 * a, .88 * b - (b < 1 ? 0 : 0), .92 * a, .92 * b]; g.setAttribute('position', new THREE.Float32BufferAttribute([0, y[0], 0, x, y[2], 0, 0, y[1], 0, x, y[3], 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 100, 0, 0, 18, 100, 18], 2)); g.setIndex([0, 1, 2, 1, 3, 2]); g.computeVertexNormals(); const m = mesh(g, mat, k); m.receiveShadow = false; return m; };
    band(0, .945, net); const t = std('#fff', { side: 2 }); band(.945, 1, t, true).position.z = .008; band(.945, 1, t).position.z = -.008;
  }
  for (const [x, z, h] of [[-17, -24, 9], [-6, -27, 6], [7, -25, 8], [19, -22, 10], [-22, 2, 8], [23, 5, 9], [-16, 25, 8], [4, 28, 7], [18, 24, 9]]) { // buildings, so the view has a horizon
    const m = mesh(new THREE.BoxGeometry(9, h, 5), std(['#f2dcc0', '#e9b89a', '#f6ead8'][(h + 27) % 3])); m.position.set(x, h / 2, z); if (Math.abs(x) > 20) m.rotation.y = Math.PI / 2;
  }
}
const ball = mesh(new THREE.SphereGeometry(Config.Ball.radius * Config.Ball.visualScale, 20, 14), new THREE.MeshStandardMaterial({ color: '#d8ff3e', emissive: '#9fc41c', emissiveIntensity: .7 }), true);
const disc = (r, color, opacity, inner = 0) => { const m = mesh(inner ? new THREE.RingGeometry(inner, r, 40) : new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = .012; return m; };
const shadow = disc(.075, '#000', .5), ring = disc(.4, '#5dff9b', .9, .31), aim = disc(.32, '#ff8a3d', .85);
const TR = 14, trailAt = [], trail = mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .4, side: 2, depthWrite: false, blending: THREE.AdditiveBlending }));
trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR * 6), 3)); trail.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(TR * 6), 3)); trail.frustumCulled = false;
trail.geometry.setIndex([...Array(TR - 1).keys()].flatMap(i => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]));
const grey = std('#7d8894'), partner = new THREE.Group(); // plain on purpose: a stand-in
{ const b = new THREE.Mesh(new THREE.CapsuleGeometry(.23, .95, 6, 14), grey), h = new THREE.Mesh(new THREE.SphereGeometry(.16, 18, 12), grey); b.position.y = .75; h.position.y = 1.58; b.castShadow = h.castShadow = true; partner.add(b, h); scene.add(partner); }

// ---- Racket and arms (same three-point swing as the Roblox version)
const racket = new THREE.Group(), arms = [];
{
  const dark = std('#20262e', { roughness: .45 }), orange = std('#e4572e', { roughness: .4 }), face = new THREE.Mesh(new THREE.CylinderGeometry(.128, .128, .034, 36), dark), rim = new THREE.Mesh(new THREE.TorusGeometry(.13, .013, 10, 40), orange);
  face.rotation.x = Math.PI / 2; racket.add(face, rim);
  const hole = new THREE.CircleGeometry(.0055, 8), holes = new THREE.InstancedMesh(hole, new THREE.MeshBasicMaterial({ color: '#0b0e12' }), 100), M = new THREE.Matrix4(); let n = 0;
  for (let x = -4; x <= 4; x++) for (let y = -4; y <= 4; y++) if (x * x + y * y < 13) for (const s of [1, -1]) if (n < 100) holes.setMatrixAt(n++, M.makeRotationY(s > 0 ? 0 : Math.PI).setPosition(x * .024, y * .024, .0175 * s));
  holes.count = n; racket.add(holes);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.018, .11, .028), orange); b.position.set(s * .036, -.17, 0); b.rotation.z = -s * .5; racket.add(b); }
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(.017, .12, 4, 12), std('#f2f2f2')); grip.position.y = -.27; racket.add(grip); scene.add(racket);
  const skin = std('#c98f6b', { roughness: .7 }), sleeve = std('#ffffff');
  for (let i = 0; i < 2; i++) { const a = { up: new THREE.Mesh(new THREE.CylinderGeometry(.057, .066, 1, 18), sleeve), low: new THREE.Mesh(new THREE.CylinderGeometry(.03, .045, 1, 14), skin), elbow: new THREE.Mesh(new THREE.SphereGeometry(.0445, 14, 10), skin), hand: new THREE.Mesh(new THREE.SphereGeometry(.042, 14, 10), skin) }; scene.add(...Object.values(a)); arms.push(a); }
}
const rig = { time: 9, length: 1, plan: null, pos: v3(0, 1, 7), rot: new THREE.Quaternion(), free: 1 };
const limb = (m, a, b) => { const d = b.clone().sub(a), l = d.length() || .001; m.position.copy(a).addScaledVector(d, .5); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(v3(0, 1, 0), d.divideScalar(l)); };
function swing(time, at, side, high) { rig.time = 0; rig.length = Math.max(.05, time); rig.plan = { at, side, high }; }
function moveRig(dt, eye, body, hand, prep, prepSide) {
  rig.time += dt;
  const turn = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), body), M = new THREE.Matrix4();
  const p = (x, y, z, t, l) => { const Z = v3(-l[0] * hand, -l[1], -l[2]).normalize(), T = v3(t[0] * hand, t[1], t[2]), Y = T.addScaledVector(Z, -T.dot(Z)).normalize(), X = v3(0, 0, 0).crossVectors(Y, Z); return { p: v3(x * hand, y, z).applyQuaternion(turn).add(eye), q: turn.clone().multiply(new THREE.Quaternion().setFromRotationMatrix(M.makeBasis(X, Y, Z))) }; };
  const mix = (a, b, t) => ({ p: a.p.clone().lerp(b.p, t), q: a.q.clone().slerp(b.q, t) });
  const back = (s, high) => high ? p(.42 * s, .1, .05, [.2 * s, 1, .3], [s, 0, -.4]) : p(.62 * s, -.35, -.1, [.8 * s, .45, .35], [s, .1, -.5]);
  const ready = p(.16, -.36, -.55, [-.45, .8, -.3], [-.35, 0, -1]), plan = rig.plan; let goal = ready, quick = 14;
  if (plan && rig.time < rig.length + .4) {
    const s = plan.side, h = plan.at ? v3(plan.at.x, plan.at.y, plan.at.z).sub(eye).applyQuaternion(turn.clone().invert()) : v3(.6 * s * hand, -.5, -.5);
    const meet = p(h.x * hand, h.y, h.z, [s, plan.high ? .9 : .25, -.15], [-.1 * s, .08, -1]), through = p(-.4 * s, plan.high ? -.45 : .02, -.55, [-.6 * s, .8, -.1], [-s, -.1, -.5]);
    if (rig.time < rig.length) { const u = rig.time / rig.length; goal = mix(back(s, plan.high), meet, u * u); } else { const u = Math.min(1, (rig.time - rig.length) / .22); goal = mix(meet, through, 1 - (1 - u) * (1 - u)); }
    quick = 60;
  } else if (prep > 0) goal = mix(ready, back(prepSide, false), Math.min(1, prep * 1.6));
  const k = 1 - Math.exp(-dt * quick); rig.pos.lerp(goal.p, k); rig.rot.slerp(goal.q, k); if (rig.pos.distanceTo(goal.p) > 1) { rig.pos.copy(goal.p); rig.rot.copy(goal.q); }
  racket.position.copy(rig.pos); racket.quaternion.copy(rig.rot);
  const busy = plan && rig.time < rig.length + .35 && plan.side > 0; rig.free += ((busy ? 0 : 1) - rig.free) * Math.min(1, dt * 12);
  const local = (x, y, z) => v3(x, y, z).applyQuaternion(rig.rot).add(rig.pos), world = (x, y, z) => v3(x, y, z).applyQuaternion(turn).add(eye);
  const hands = [local(0, -.27, 0), local(0, -.16, .02).lerp(world(-.3 * hand, -.5, -.42), 1 - rig.free)];
  arms.forEach((a, i) => { const s = (i ? -1 : 1) * hand, from = world(.21 * s, -.34, .06), to = hands[i], d = from.distanceTo(to), bend = Math.sqrt(Math.max(0, .3 * .3 - d * d / 4)), el = from.clone().lerp(to, .5).add(v3(.35 * s, -1, .1).applyQuaternion(turn).normalize().multiplyScalar(bend + .03)); limb(a.up, from, el); limb(a.low, el, to); a.elbow.position.copy(el); a.hand.position.copy(to); });
}

// ---- Simple made-in-code sounds, placed where the ball is
let audio = null;
function wake() { try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch {} }
const TONE = { racket: [310, .07, .9, .5], turf: [120, .06, .5, .35], floor: [120, .06, .5, .3], glass: [540, .16, .55, .15], mesh: [1500, .2, .4, .8], net: [90, .1, .35, .7], tape: [200, .08, .5, .6] };
function sound(name, power, at) {
  if (!audio || audio.state !== 'running' || get('sound') === 'Off') return;
  const [hz, long, loud, noise] = TONE[name], t = audio.currentTime, g = audio.createGain(), pan = audio.createStereoPanner?.() || audio.createGain(), d = v3(at.x, at.y, at.z).sub(camera.position), far = d.length(), right = d.dot(v3(1, 0, 0).applyQuaternion(camera.quaternion)) / (far || 1);
  if (pan.pan) pan.pan.value = clamp(right * .85, -1, 1);
  g.gain.setValueAtTime(loud * clamp(power / 14, .15, 1) / (1 + far * .12), t); g.gain.exponentialRampToValueAtTime(.0005, t + long); g.connect(pan); pan.connect(audio.destination);
  const o = audio.createOscillator(); o.type = name === 'glass' ? 'sine' : 'triangle'; o.frequency.setValueAtTime(hz * 1.3, t); o.frequency.exponentialRampToValueAtTime(hz * .7, t + long); o.connect(g); o.start(t); o.stop(t + long);
  const n = audio.createBufferSource(), b = audio.createBuffer(1, audio.sampleRate * long | 0, audio.sampleRate), c = b.getChannelData(0), ng = audio.createGain(); for (let i = 0; i < c.length; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / c.length) ** 3; n.buffer = b; ng.gain.value = noise; n.connect(ng); ng.connect(g); n.start(t);
}

// ---- Screen messages
const news = $('.news'), shot = $('.shot'); let newsFor = 0, shotFor = 0;
const say = (t, s = 3) => { news.textContent = t; newsFor = s; };

// ---- Controls: one set of actions for touch, mouse and keyboard, and controller
const me = V(.6, 0, 7.2), key = {}, stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }, finger = { id: null };
let playing = false, holding = false, held = 0, slice = false, lookBack = false, lookX = 0, lookY = 0, aimX = 0, aimZ = .5, yaw = 0, pitch = 0, yawV = 0, pitchV = 0, body = 0, freeYaw = 0, freePitch = 0, calm = 0, ringFor = 0, ringAt = null, turning = 0;
const press = () => { if (!playing || holding) return; holding = true; held = 0; game.press({ ...me }); };
const release = lob => { if (!holding) return; holding = false; game.release({ player: { ...me }, charge: clamp(held / Config.Player.chargeTime, 0, 1), lob, slice, aimX, aimZ }); held = 0; };
const touchMode = on => document.body.classList.toggle('touch', on); touchMode(matchMedia('(pointer:coarse)').matches);
const view = $('#view'), knob = $('.stick');
view.addEventListener('pointerdown', e => {
  if (!playing) return; e.preventDefault();
  if (e.pointerType === 'mouse') { if (document.pointerLockElement !== view) { try { view.requestPointerLock()?.catch?.(() => {}); } catch {} } finger.lob = e.button === 2; press(); return; }
  touchMode(true); try { view.setPointerCapture(e.pointerId); } catch {}
  if (e.clientX < innerWidth * .45) { if (stick.id === null) { Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }); knob.style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; } }
  else if (finger.id === null) { Object.assign(finger, { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }); press(); }
});
addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { if (playing) { lookX += e.movementX * .0035; lookY += e.movementY * .0035; } return; }
  if (e.pointerId === stick.id) { const x = (e.clientX - stick.ox) / 50, y = (e.clientY - stick.oy) / 50, l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; knob.firstChild.style.transform = `translate(${stick.x * 40}px,${stick.y * 40}px)`; }
  else if (e.pointerId === finger.id) { lookX += (e.clientX - finger.x) * .008; lookY += (e.clientY - finger.y) * .008; finger.x = e.clientX; finger.y = e.clientY; }
});
const lift = e => {
  if (e.pointerType === 'mouse') { release(finger.lob); return; }
  if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.display = 'none'; knob.firstChild.style.transform = ''; }
  else if (e.pointerId === finger.id) { finger.id = null; const up = finger.sy - e.clientY; release(performance.now() - finger.t < 350 && up > 60 && up > Math.abs(e.clientX - finger.sx) * 1.5); }
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
for (const n of ['contextmenu', 'selectstart', 'gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault());
const nextDrill = () => set('drill', (options.drill[2] + 1) % Drills.length);
const act = { KeyF: () => game.newBall(), KeyR: nextDrill, KeyB: () => game.startServe(), KeyM: () => menu(true) };
addEventListener('keydown', e => { if (e.target.tagName === 'SELECT') return; if (e.code === 'Escape' && !$('#panel').hidden) return menu(false); key[e.code] = true; if (playing && !e.repeat) act[e.code]?.(); if (playing && /Arrow|Space/.test(e.code)) e.preventDefault(); });
addEventListener('keyup', e => { key[e.code] = false; }); addEventListener('blur', () => { for (const k in key) key[k] = false; });
$('#ball').onclick = e => { game.newBall(); e.target.blur(); }; $('#serve').onclick = e => { game.startServe(); e.target.blur(); }; $('#menu').onclick = () => menu(true); $('#done').onclick = () => menu(false);
for (const [id, f] of [['#back', on => lookBack = on], ['#slice', null]]) { const b = $(id); b.onpointerdown = e => { e.preventDefault(); if (f) { f(true); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch {} } else b.classList.toggle('on', slice = !slice); }; if (f) b.onpointerup = b.onpointercancel = () => { f(false); b.classList.remove('on'); }; }
function menu(open) { $('#panel').hidden = !open; playing = !open; holding = false; if (open) document.exitPointerLock?.(); }
for (const k in options) { $('#o-' + k).value = options[k][2]; $('#o-' + k).onchange = e => set(k, +e.target.value); }
$('#go').onclick = () => { wake(); $('#start').hidden = true; playing = true; game.newBall(); };
addEventListener('pointerdown', wake); document.addEventListener('visibilitychange', () => { last = 0; });
const pad = { hit: false, lob: false, b: [] };
function gamepad(dt) {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) return [0, 0];
  const on = i => !!g.buttons[i]?.pressed, dead = v => Math.abs(v) > .15 ? v : 0, was = pad.b; pad.b = g.buttons.map(b => b.pressed);
  for (const [i, lob] of [[7, false], [5, true]]) { if (on(i) && !was[i]) press(); if (!on(i) && was[i]) release(lob); }
  if (playing) for (const [i, f] of [[3, act.KeyF], [2, act.KeyR], [1, act.KeyB], [12, act.KeyM]]) if (on(i) && !was[i]) f();
  if (on(6) !== !!was[6]) slice = on(6); if (on(4) !== !!was[4]) lookBack = on(4);
  lookX += dead(g.axes[2] || 0) * 1.8 * dt; lookY += dead(g.axes[3] || 0) * 1.8 * dt; return [dead(g.axes[0] || 0), dead(g.axes[1] || 0)];
}

// ---- The practice session
const game = new Practice(e => {
  if (e.kind === 'touch') sound(e.surface, e.speed, e.pos);
  else if (e.kind === 'hit') {
    sound('racket', e.power, e.at); trailAt.length = 0;
    if (e.mine) { calm = .1; const w = Math.abs(e.timing) < .24 ? 'Perfect' : e.timing > 0 ? 'Early' : 'Late'; $('.shot span').textContent = `${e.label}: ${w.toLowerCase()}`; $('.shot b').style.left = 50 - clamp(e.timing, -1, 1) * 50 + '%'; shotFor = 1.4; }
  } else if (e.kind === 'swing') swing(e.time / (game.assisted ? Config.Sim.assistedPace : 1), e.at, e.side >= 0 ? 1 : -1, e.at.y > 1.5);
  else if (e.kind === 'whiff') { swing(.12, null, 1, false); say('Missed: get closer, or let go a little before the ball arrives', 1.8); }
  else if (e.kind === 'feed') say(`${e.label}: ${e.hint}`, 4);
  else if (e.kind === 'stance') { me.x = e.at.x; me.z = e.at.z; say(`${e.attempt === 1 ? 'First' : 'Second'} serve from the ${e.right ? 'right' : 'left'}. Hold to drop the ball, let go at the top of the bounce`, 6); }
  else if (e.kind === 'serveAgain') say(e.why, 2.5);
  else if (e.kind === 'serveResult') say((e.verdict === 'fault' ? 'Fault: ' : '') + e.why, 2);
  else if (e.kind === 'over') say(e.why + (game.drill.rally ? `. Shots: ${e.count}. Best: ${e.best}` : ''), 2);
});
function apply(k) {
  if (k === 'drill') { game.drill = Drills[options.drill[2]]; if (!$('#start').hidden) return; game.newBall(); }
  if (k === 'mode') game.assisted = get('mode') === 'Assisted'; if (k === 'hand') game.hand = get('hand') === 'Right' ? 1 : -1;
  if (k === 'dot') $('.dot').hidden = get('dot') === 'Off'; if (k === 'fov') size();
}
function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * quality); renderer.setSize(w, h, false); camera.aspect = w / h; const f = +get('fov'); camera.fov = w >= h ? f : Math.min(105, 2 * Math.atan(Math.tan(f * Math.PI / 360) / (w / h) * .62) * 180 / Math.PI); camera.updateProjectionMatrix(); }
let quality = 1; addEventListener('resize', size); for (const k of ['drill', 'mode', 'hand', 'dot', 'fov']) apply(k);

// ---- One frame: input, physics, camera, racket, screen
let last = 0, slow = 0; const eye = v3(me.x, 1.62, me.z);
function frame(now) {
  requestAnimationFrame(frame);
  const real = last ? (now - last) / 1000 : 1 / 60; last = now; const dt = clamp(real, .001, .1);
  if (playing) { slow = real > 1 / 42 ? slow + 1 : Math.max(0, slow - 2); if (slow > 90 && quality > .55) { quality -= .2; slow = 0; size(); } } // sharper or smoother: smoother wins
  const [gx, gz] = gamepad(dt), free = get('tracking') === 'Off';
  let x = stick.x + gx + (key.KeyD || key.ArrowRight ? 1 : 0) - (key.KeyA || key.ArrowLeft ? 1 : 0), z = stick.y + gz + (key.KeyS || key.ArrowDown ? 1 : 0) - (key.KeyW || key.ArrowUp ? 1 : 0); const l = Math.max(1, Math.hypot(x, z));
  if (playing) {
    x /= l; z /= l; if (free) [x, z] = [x * Math.cos(yaw) + z * Math.sin(yaw), z * Math.cos(yaw) - x * Math.sin(yaw)]; // otherwise moving is relative to the net, whatever the view does
    me.x = clamp(me.x + x * Config.Player.speed * dt, -4.65, 4.65); me.z = clamp(me.z + z * Config.Player.speed * dt, .5, 9.65);
    if (holding) held += dt;
    if (free) { freeYaw -= lookX; freePitch = clamp(freePitch - lookY, -1.2, 1.2); aimX = clamp(-Math.tan(clamp(yaw, -1, 1)) * (me.z + 7) / 4.3 + me.x / 4.3, -1, 1); }
    else { aimX = clamp(aimX + lookX * .7, -1, 1); aimZ = clamp(aimZ - lookY * .6, 0, 1); }
    game.update(dt);
  }
  lookX = lookY = 0;
  const seen = game.seen(), mode = CameraMath.modes[get('tracking')], back = lookBack || key.KeyQ;
  eye.lerp(v3(me.x, 1.62, me.z), 1 - Math.exp(-dt * 30)); if (Math.hypot(eye.x - me.x, eye.z - me.z) > 1.3) eye.set(me.x, 1.62, me.z);
  let gy = 0, gp = -.07, most = mode.maxSpeed;
  if (free) { gy = freeYaw + (back ? Math.PI : 0); gp = freePitch; most = 12; } else if (back) { gy = yaw < 0 ? -Math.PI : Math.PI; most = 12; } else if (seen) [gy, gp] = CameraMath.goal(eye, seen, mode, yaw);
  if (seen && !free && (seen.x - me.x) ** 2 + (seen.z - me.z) ** 2 < 1.1) calm = Math.max(calm, .03); calm = Math.max(0, calm - dt);
  const was = yaw;
  if (calm > 0) { yawV *= Math.exp(-dt * 12); pitchV *= Math.exp(-dt * 12); yaw += yawV * dt; pitch += pitchV * dt; } else { const t = free ? .02 : .12; [yaw, yawV] = CameraMath.damp(yaw, gy, yawV, t, most, dt); [pitch, pitchV] = CameraMath.damp(pitch, gp, pitchV, t * 1.4, most, dt); }
  turning = Math.abs(yaw - was) / dt; body += (clamp(CameraMath.wrap(yaw), -1.6, 1.6) * .8 - body) * (1 - Math.exp(-dt * 10));
  camera.position.copy(eye); camera.rotation.set(pitch, yaw, 0, 'YXZ'); camera.updateMatrixWorld();

  ball.visible = shadow.visible = trail.visible = !!seen;
  if (seen) {
    ball.position.set(seen.x, seen.y, seen.z); shadow.position.set(seen.x, .012, seen.z);
    if (playing) trailAt.unshift(ball.position.clone()); trailAt.length = Math.min(trailAt.length, TR);
    const p = trail.geometry.attributes.position, c = trail.geometry.attributes.color, w = v3(0, 0, 0);
    for (let i = 0; i < TR; i++) { const a = trailAt[Math.min(i, trailAt.length - 1)] || ball.position, b = trailAt[Math.min(i + 1, trailAt.length - 1)] || a, f = 1 - i / TR; w.copy(a).sub(b).cross(a.clone().sub(camera.position)).normalize().multiplyScalar(.04 * f); p.setXYZ(i * 2, a.x + w.x, a.y + w.y, a.z + w.z); p.setXYZ(i * 2 + 1, a.x - w.x, a.y - w.y, a.z - w.z); for (const k of [0, 1]) c.setXYZ(i * 2 + k, .7 * f, .9 * f, .25 * f); }
    p.needsUpdate = c.needsUpdate = true;
  } else trailAt.length = 0;
  partner.position.set(game.partnerAt.x, 0, game.partnerAt.z);
  aim.position.set(aimX * 4.3, .012, -clamp(7.4 + (aimZ - .5) * 4, 2.2, 9.3));
  if ((ringFor -= dt) <= 0) { ringFor = .1; ringAt = game.assisted && game.ball && !game.rally.over && game.rally.hitter === -1 ? Swing.meet(game.ball, me, 1, game.bounces, game.hand) : null; }
  ring.visible = !!ringAt; if (ringAt) ring.position.set(ringAt.x, .013, ringAt.z);
  moveRig(dt, eye, body, game.hand, holding ? clamp(held / .35, .05, 1) : 0, seen && (seen.x - me.x) * game.hand < 0 ? -1 : 1);

  if ((newsFor -= dt) < 0) news.textContent = ''; shot.classList.toggle('on', (shotFor -= dt) > 0);
  $('.shade').style.opacity = get('comfort') === 'On' ? clamp((turning - 1.5) / 4, 0, .75) : 0;
  let side = ''; if (seen && playing) { const q = ball.position.clone().project(camera), at = camera.worldToLocal(ball.position.clone()); if (at.z > 0 || Math.abs(q.x) > 1 || Math.abs(q.y) > 1) side = at.x > 0 ? ' r' : ' l'; } const a = $('.arrow'); a.className = 'arrow' + side; a.style.top = '45%';
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
window.padel = { game, me, set, renderer, get ring() { return ringAt; } }; // for the automatic check
