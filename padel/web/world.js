// The court, the venue round it, light, ball, marks on the floor and small effects.
import { THREE, v3, clamp, rgb, model, paint, turfTexture, grainTexture, wireTexture, glassTexture, cityTexture, glowTexture } from './assets.js';
import { Config, Venues } from './shared.js';
const C = Config.Court;
export const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('#view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02;
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(80, 1, .04, 420); scene.add(camera);
const hemi = new THREE.HemisphereLight('#fff', '#888', 1), sun = new THREE.DirectionalLight('#fff', 2), back = new THREE.DirectionalLight('#fff', .5); scene.add(hemi, sun, sun.target, back);
sun.castShadow = true; Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 14, bottom: -14, near: 2, far: 60 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = .025;
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });

// ---- court
const turfMap = turfTexture(); const turf = std('#fff', { map: turfMap, roughness: .96 }), frame = std('#fff', { roughness: .42, metalness: .55 }), clampMat = std('#b9c4cc', { roughness: .3, metalness: .9 });
const glass = new THREE.MeshStandardMaterial({ map: glassTexture(), transparent: true, roughness: .06, metalness: 0, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.1 });
const fence = new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: .8 }), netMat = new THREE.MeshBasicMaterial({ map: wireTexture('#10181f', 9), transparent: true, side: THREE.DoubleSide, opacity: .92 }), tape = std('#fff', { side: THREE.DoubleSide }), lineMat = std('#fff', { roughness: .9 });
const court = new THREE.Group(); scene.add(court);
export async function buildCourt() {
  const m = await model('court'), pick = { frame, clamp: clampMat, fence, net: netMat, tape, turf, line: lineMat };
  for (const p of m.meshes) {
    if (p.material === 'glass') continue;
    const uv = p.geometry.attributes.uv; // the models' texture coordinates are metres
    if (uv) { const k = { turf: .5, fence: 8, net: 22 }[p.material] || 1; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k); }
    const o = new THREE.Mesh(p.geometry, pick[p.material]); o.castShadow = ['frame', 'tape'].includes(p.material); o.receiveShadow = ['turf', 'line'].includes(p.material); if (p.material === 'fence') o.renderOrder = 3; if (p.material === 'net') o.renderOrder = 2; court.add(o);
  }
  // panes: one plane each, so the light streaks sit where they should
  const L = C.halfLength, W = C.halfWidth, pane = (w, h, x, y, z, turn) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w - .012, h - .012), glass); o.position.set(x, y, z); o.rotation.y = turn; o.renderOrder = 4; court.add(o); };
  for (const e of [-1, 1]) { for (let i = 0; i < 5; i++) pane(2, 3, -W + 1 + 2 * i, 1.5, e * (L + .006), 0); for (const s of [-1, 1]) { pane(2, 3, s * (W + .006), 1.5, e * 9, Math.PI / 2); pane(2, 2, s * (W + .006), 1, e * 7, Math.PI / 2); } }
}

// ---- sky and surroundings
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: v3(0, 1, 0) }, disc: { value: 0 }, stars: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 top, low, sun, dir; uniform float disc, stars;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.99,78.23,37.72))) * 43758.55); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i.xyx),h((i+vec2(1,0)).xyx),f.x),mix(h((i+vec2(0,1)).xyx),h((i+1.).xyx),f.x),f.y); }
  void main(){ vec3 v = normalize(d); float y = max(v.y, 0.); vec3 c = mix(low, top, pow(y, .55)); float s = max(dot(v, dir), 0.);
  c += sun * disc * (pow(s, 900.) * 3. + pow(s, 24.) * .35 + pow(s, 5.) * .16);
  vec2 q = v.xz / (y + .16); float k = smoothstep(.52, .85, n(q * 1.3) * .6 + n(q * 3.1 + 4.) * .4) * smoothstep(.02, .2, y); c = mix(c, mix(low, sun, .35) * 1.08, k * .5 * disc);
  if (stars > 0.) { vec3 g = floor(v * 190.); float t = h(g); c += vec3(.8,.85,1.) * step(.9985, t) * smoothstep(.12, .5, y) * stars; }
  gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), skyMat); sky.frustumCulled = false; scene.add(sky);
const seaMat = new THREE.ShaderMaterial({ uniforms: { t: { value: 0 }, near: { value: new THREE.Color('#1c6f94') }, far: { value: new THREE.Color('#f0a070') }, sun: skyMat.uniforms.sun, dir: skyMat.uniforms.dir },
  vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `varying vec3 w; uniform float t; uniform vec3 near, far, sun, dir; float h(vec2 p){ return fract(sin(dot(p, vec2(12.99,78.23))) * 43758.55); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
  void main(){ float d = length(w.xz - cameraPosition.xz); float k = n(vec2(w.x * .35, w.z * 1.1 + t * .8)) * .5 + n(vec2(w.x * .9 - t * .5, w.z * 2.4)) * .5;
  vec3 v = normalize(w - cameraPosition), c = mix(near, far, smoothstep(15., 190., d)); c *= .86 + .28 * k; vec2 a = normalize(dir.xz), b = normalize(v.xz);
  float glint = pow(max(dot(a, b), 0.), 90.); c += sun * glint * (smoothstep(.5, .72, k) * 1.5 + .25); gl_FragColor = vec4(c, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
const sea = new THREE.Mesh(new THREE.PlaneGeometry(600, 300), seaMat); sea.rotation.x = -Math.PI / 2; sea.position.set(0, -.55, -184); scene.add(sea);
const grain = grainTexture(), windows = cityTexture(), glow = glowTexture();
let venue = null, board = null, crowd = null, joy = 0; const venues = {};
const pmrem = new THREE.PMREMGenerator(renderer);
export const venueName = () => venue?.id;
export async function setVenue(id, low) {
  const spec = Venues.get(id), pack = await model('venue_' + id), fan = spec.crowd ? await model('fan') : null;
  if (venue) venue.group.visible = false;
  let v = venues[id];
  if (!v) {
    v = venues[id] = { id, spec, group: new THREE.Group() }; scene.add(v.group);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(id === 'rooftop' ? 30 : 60, id === 'rooftop' ? 32 : 60), std(rgb(spec.floor), { map: grain.clone(), roughness: .9 })); ground.material.map.repeat.set(18, 18); ground.rotation.x = -Math.PI / 2; ground.position.y = -.03; ground.receiveShadow = true; v.group.add(ground);
    for (const p of pack.meshes) {
      const k = p.material, info = pack.materials[k]; let m;
      if (k === 'glow') m = new THREE.MeshBasicMaterial({ vertexColors: true });
      else if (k === 'board') { board ||= boardTexture(); const uv = p.geometry.attributes.uv, a = p.geometry.attributes.position, n = p.geometry.attributes.normal; for (let i = 0; uv && i < uv.count; i++) uv.setXY(i, (n.getZ(i) > .5 ? a.getX(i) : n.getZ(i) < -.5 ? -a.getX(i) : n.getX(i) > .5 ? -a.getZ(i) : a.getZ(i)) / 8, uv.getY(i) / .9 + .5); m = new THREE.MeshBasicMaterial({ map: board }); } // the text must read from where you stand
      else if (k === 'city') { const uv = p.geometry.attributes.uv; for (let i = 0; uv && i < uv.count; i++) uv.setXY(i, uv.getX(i) / 13, uv.getY(i) / 13); m = std('#fff', { vertexColors: true, emissive: '#ffffff', emissiveMap: windows, emissiveIntensity: 1.15 }); }
      else m = std('#fff', { vertexColors: true, roughness: info.rough, metalness: info.metal * .6, side: k === 'leaf' ? THREE.DoubleSide : THREE.FrontSide });
      const o = new THREE.Mesh(p.geometry, m); o.receiveShadow = !['glow', 'board', 'city'].includes(k); o.castShadow = id === 'sunset' && (k === 'metal' || k === 'wood' || k === 'leaf'); v.group.add(o);
    }
    for (const l of spec.shapes.filter(s => s[9] === 'glow' && spec.id !== 'club').slice(0, 60)) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: rgb(l[8]), transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(l[1], l[2], l[3]); s.scale.setScalar(clamp(Math.max(l[4], l[6]) * 2.2, .9, 3.4)); if (Math.max(l[4], l[6]) < 6) v.group.add(s); }
    if (fan) {
      const people = spec.shapes.filter(s => s[0] === 'person'), skins = ['#f0c4a0', '#d9a07a', '#a86f4c', '#7a4a30', '#e8b48c'], hairs = ['#2a1a12', '#5a3822', '#b98a4a', '#15110f', '#7a3a22'];
      v.people = people.map(s => ({ x: s[1], y: s[2], z: s[3], turn: s[7] * Math.PI / 180, size: s[5], beat: rnd() * 6, eager: rnd() })); v.crowds = fan.meshes.map(p => { const o = new THREE.InstancedMesh(p.geometry, std('#fff', { roughness: .95 }), people.length); people.forEach((s, i) => o.setColorAt(i, p.material === 'shirt' ? rgb(s[8]) : new THREE.Color(p.material === 'skin' ? skins[i * 7 % 5] : p.material === 'hair' ? hairs[i * 3 % 5] : '#23304a'))); v.group.add(o); return o; });
    }
  }
  venue = v; v.group.visible = true; crowd = v.crowds; seatCrowd(0, true);
  hemi.color.copy(rgb(spec.sky)).lerp(new THREE.Color('#fff'), .45); hemi.groundColor.copy(rgb(spec.floor)).multiplyScalar(.75); hemi.intensity = spec.fill * 1.35;
  sun.color.copy(rgb(spec.sun)); sun.intensity = spec.sunPower * 1.35; const d = v3(...spec.sunAt).normalize(); sun.position.copy(d).multiplyScalar(30); back.position.set(-d.x * 20, 14, -d.z * 20); back.color.copy(rgb(spec.horizon)); back.intensity = .55;
  skyMat.uniforms.top.value.copy(rgb(spec.sky)); skyMat.uniforms.low.value.copy(rgb(spec.horizon)); skyMat.uniforms.sun.value.copy(rgb(spec.sun)); skyMat.uniforms.dir.value.copy(d); skyMat.uniforms.disc.value = spec.sea ? 1 : 0; skyMat.uniforms.stars.value = id === 'rooftop' ? 1 : 0; sea.visible = spec.sea;
  scene.fog = spec.haze ? new THREE.FogExp2(rgb(spec.horizon), spec.haze) : null; turf.color.copy(rgb(spec.turf)).multiplyScalar(1.12); frame.color.copy(rgb(spec.frame)); fence.map?.dispose(); fence.map = wireTexture('#' + rgb(spec.frame).getHexString(), 4.5); fence.needsUpdate = true;
  // reflections: a small copy of this sky with bright windows in it
  const e = new THREE.Scene(), box = new THREE.Mesh(new THREE.SphereGeometry(20, 16, 12), skyMat.clone()); e.add(box); for (const [x, y, z, w] of [[-9, 9, -4, 5], [8, 10, 5, 5], [0, 12, 0, 3]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5, 4.6), side: 2 })); p.position.set(x, y, z); p.lookAt(0, 0, 0); e.add(p); }
  scene.environment?.dispose?.(); scene.environment = pmrem.fromScene(e, .02).texture; scene.environmentIntensity = spec.indoor || id === 'rooftop' ? .4 : .55; quality(low);
}
let sr = 77; const rnd = () => (sr = sr * 48271 % 2147483647) / 2147483647;
function boardTexture() { return paint(1024, 128, (g, w, h) => { g.fillStyle = '#0f1c38'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4572e'; for (const x of [8, 520]) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 60, 0); g.lineTo(x + 96, 0); g.lineTo(x + 36, h); g.fill(); } g.fillStyle = '#f6efe2'; g.font = '800 62px "Barlow Condensed",Barlow,sans-serif'; g.textBaseline = 'middle'; g.fillText('FOUR WALLS PADEL', 120, 68, 370); g.fillText('READ THE GLASS', 632, 68, 370); }, true); }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = v3(0, 1, 0);
function seatCrowd(t, still) { if (!crowd) return; venue.people.forEach((p, i) => { const up = still ? 0 : joy * (p.eager > .35 ? Math.abs(Math.sin(t * 7 + p.beat)) * .24 : .04); M.compose(v3(p.x, p.y + up + (joy > .3 && p.eager > .35 ? .16 : 0), p.z), Q.setFromAxisAngle(UP, p.turn), v3(1, p.size, 1)); for (const c of crowd) c.setMatrixAt(i, M); }); for (const c of crowd) c.instanceMatrix.needsUpdate = true; }
export function cheer(power) { joy = Math.max(joy, power); }
export let pixels = 1;
export function quality(low) {
  const want = low ? 1 : 2; pixels = Math.min(devicePixelRatio || 1, want); renderer.setPixelRatio(pixels); const s = low ? 1024 : 2048; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}
export function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

// ---- ball, trail and marks
export const ballMat = new THREE.MeshStandardMaterial({ color: '#d8ff3e', emissive: '#a9cf22', emissiveIntensity: .55, roughness: .9 }), seam = std('#f7fae8');
export const ball = new THREE.Group(); scene.add(ball);
export async function buildBall() { for (const p of (await model('ball')).meshes) { const o = new THREE.Mesh(p.geometry, p.material === 'felt' ? ballMat : seam); o.scale.setScalar(Config.Ball.visualScale); o.castShadow = true; ball.add(o); } }
const flat = (inner, r, color, opacity, y = .014) => { const o = new THREE.Mesh(inner ? new THREE.RingGeometry(inner, r, 48) : new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = y; o.visible = false; o.renderOrder = 1; scene.add(o); return o; };
export const marks = { shadow: flat(0, .085, '#03070c', .5, .012), stand: flat(.3, .37, '#d8ff3e', .95), stand2: flat(.97, 1, '#fff', .8), aim: flat(.24, .32, '#ff7a4d', .95), aimDot: flat(0, .07, '#ff7a4d', .95), ghost: flat(.33, .42, '#fff', .95), target: flat(0, 1, '#d8ff3e', .16, .009) };
export const zones = [0, 1].map(() => { const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#d8ff3e', transparent: true, opacity: .17, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = .009; o.visible = false; scene.add(o); return o; });
const N = 22, path = [], TRAILS = { classic: ['#f4ffb0', 0], sea: ['#59d3ff', 0], ember: ['#ff8a3d', 0], ribbon: ['#ff6fb0', 0], stars: ['#ffe27a', 1] };
const trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); trail.frustumCulled = false; trail.renderOrder = 5; scene.add(trail);
trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); trail.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); trail.geometry.setIndex([...Array(N - 1).keys()].flatMap(i => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]));
let trailColor = new THREE.Color('#f4ffb0'), sparkle = 0; export function setTrail(id) { const t = TRAILS[id] || TRAILS.classic; trailColor = new THREE.Color(t[0]); sparkle = t[1]; }
export function cutTrail() { path.length = 0; }
export function drawBall(at, spin, dt, hidden) {
  ball.visible = !!at && !hidden; marks.shadow.visible = ball.visible && Math.abs(at?.x) < 17; trail.visible = ball.visible;
  if (!ball.visible) { path.length = 0; return; }
  if (path.length && path[path.length - 1].distanceTo(at) > 2.5) path.length = 0;
  ball.position.copy(at); const w = spin.length(); if (w > .1) ball.quaternion.premultiply(Q.setFromAxisAngle(spin.clone().divideScalar(w), Math.min(w, 60) * dt));
  marks.shadow.position.set(at.x, .012, at.z); marks.shadow.material.opacity = clamp(.62 - at.y * .1, .16, .6); marks.shadow.scale.setScalar(1 + at.y * .12);
  if (!path.length || path[path.length - 1].distanceTo(at) > .04) path.push(at.clone()); while (path.length > N) path.shift();
  const p = trail.geometry.attributes.position, c = trail.geometry.attributes.color, n = path.length;
  for (let i = 0; i < N; i++) { const a = path[Math.min(i, n - 1)], b = path[Math.min(i + 1, n - 1)], d = b.clone().sub(a), k = i < n ? i / Math.max(1, n - 1) : 0, s = d.cross(camera.position.clone().sub(a)).normalize().multiplyScalar(.045 * k * Math.min(1, camera.position.distanceTo(a) / 3.2)); p.setXYZ(i * 2, a.x + s.x, a.y + s.y, a.z + s.z); p.setXYZ(i * 2 + 1, a.x - s.x, a.y - s.y, a.z - s.z); const f = k * k * .5; for (const j of [0, 1]) c.setXYZ(i * 2 + j, trailColor.r * f, trailColor.g * f, trailColor.b * f); }
  p.needsUpdate = c.needsUpdate = true;
  if (sparkle && Math.random() < .5) puff(at, trailColor, 1, .3, .02);
}

// ---- effects: rings on the glass, sand from the turf, a flash at contact. A fixed pool, nothing is created while playing
const rings = [...Array(8)].map(() => { const o = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 40), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, side: THREE.DoubleSide })); o.visible = false; o.life = 0; o.renderOrder = 6; scene.add(o); return o; });
const bits = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#fff' }), 90); bits.frustumCulled = false; scene.add(bits); const bit = [...Array(90)].map(() => ({ life: 0, p: v3(), v: v3(), s: 0 })); let nextRing = 0, nextBit = 0;
export function ringAt(p, normal, color, size, life = .45) { const o = rings[nextRing = (nextRing + 1) % rings.length]; o.position.copy(p).addScaledVector(normal, .02); o.lookAt(p.clone().add(normal)); o.material.color.set(color); o.size = size; o.life = o.span = life; o.visible = true; }
export function puff(p, color, count, speed, size = .016) { for (let i = 0; i < count; i++) { const b = bit[nextBit = (nextBit + 1) % bit.length], a = Math.random() * 6.3; b.p.copy(p); b.v.set(Math.cos(a) * speed * Math.random(), speed * (.4 + Math.random() * .9), Math.sin(a) * speed * Math.random()); b.life = .5; b.s = size * (.5 + Math.random()); bits.setColorAt(nextBit, new THREE.Color(color)); } if (bits.instanceColor) bits.instanceColor.needsUpdate = true; }
export function drawWorld(dt, t) {
  seaMat.uniforms.t.value = t; if (board) board.offset.x = t * .02 % 1; sky.position.copy(camera.position);
  if (joy > 0 && crowd) { joy = Math.max(0, joy - dt * .45); seatCrowd(t); }
  for (const o of rings) if (o.life > 0) { o.life -= dt; const k = 1 - o.life / o.span; o.scale.setScalar(o.size * (.25 + .75 * Math.sqrt(k))); o.material.opacity = .85 * (1 - k); o.visible = o.life > 0; }
  bit.forEach((b, i) => { b.life -= dt; if (b.life > 0) { b.v.y -= 5 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < .01) b.p.y = .01; M.makeScale(b.s, b.s, b.s).setPosition(b.p); } else M.makeScale(0, 0, 0); bits.setMatrixAt(i, M); }); bits.instanceMatrix.needsUpdate = true;
}
