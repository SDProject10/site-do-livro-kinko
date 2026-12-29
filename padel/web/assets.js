// Models (made in Blender, packed by tools/models2web.mjs), painted textures and sounds.
import * as THREE from './three.module.min.js';
export { THREE };
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const rgb = c => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer, kept = {};
export async function model(name) {
  return kept[name] ||= fetch(`models/${name}.json`).then(r => { if (!r.ok) throw Error(name); return r.json(); }).then(d => ({
    materials: d.materials,
    meshes: d.meshes.map(m => {
      const g = new THREE.BufferGeometry(), q = new Int16Array(bytes(m.pos)), p = new Float32Array(q.length), n = q.length / 3;
      for (let i = 0; i < q.length; i++) p[i] = q[i] * m.scale;
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(m.nor)), 3, true));
      if (m.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(bytes(m.uv)), 2));
      if (m.color) { const c = new Uint8Array(bytes(m.color)), f = new Float32Array(c.length); for (let i = 0; i < c.length; i++) f[i] = (c[i] / 255) ** 2.2; g.setAttribute('color', new THREE.BufferAttribute(f, 3)); }
      const ind = bytes(m.index); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(ind) : new Uint32Array(ind), 1));
      return { name: m.name, material: m.material, geometry: g };
    }),
  }));
}

export function paint(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
let seed = 5; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
// fibres of artificial grass with sand between them; white on average, so the venue's colour tints it
export const turfTexture = () => paint(512, 512, (g, w, h) => { g.fillStyle = '#d4d4d4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 26000; i++) { const k = 178 + rnd() * 77 | 0; g.fillStyle = rnd() < .05 ? '#fff3d6' : `rgb(${k},${k},${k})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd(), 2 + rnd() * 3); } }, true);
export const grainTexture = () => paint(256, 256, (g, w, h) => { g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { const k = 205 + rnd() * 50 | 0; g.fillStyle = `rgb(${k},${k},${k})`; g.fillRect(rnd() * w, rnd() * h, 2, 2); } }, true);
export const wireTexture = (color, thick) => paint(64, 64, (g, w, h) => { g.clearRect(0, 0, w, h); g.strokeStyle = color; g.lineWidth = thick; g.strokeRect(0, 0, w, h); }, true);
// glass must always be seen: a cool tint, brighter edges and two soft streaks of light on every pane
export const glassTexture = () => paint(256, 384, (g, w, h) => {
  g.fillStyle = 'rgba(196,232,240,.13)'; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,.12)'; for (const [x, k] of [[20, 46], [92, 13]]) { g.beginPath(); g.moveTo(x + 150, 0); g.lineTo(x + 150 + k, 0); g.lineTo(x + k - 40, h); g.lineTo(x - 40, h); g.fill(); }
  g.strokeStyle = 'rgba(226,250,255,.62)'; g.lineWidth = 5; g.strokeRect(1, 1, w - 2, h - 2);
});
export const cityTexture = () => paint(256, 256, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (rnd() < .4) { g.fillStyle = ['#ffd48a', '#ffe7bd', '#ffbe6b', '#b9d7ff'][rnd() * 4 | 0]; g.globalAlpha = .35 + rnd() * .65; g.fillRect(x * 32 + 7, y * 32 + 8, 17, 15); } g.globalAlpha = 1; }, true);
export const glowTexture = () => paint(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });

// ---- the racket's face, painted from the workshop's choices
import { Racket } from './shared.js';
const css = id => { const c = Racket.colours[id] || Racket.colours.ink; return `rgb(${c.map(x => Math.round(x * 255)).join(',')})`; };
export function faceTexture(b) {
  return paint(512, 512, (g, W) => {
    const a = css(b.colour), s = css(b.second), M = W / 2; g.fillStyle = a; g.fillRect(0, 0, W, W); g.fillStyle = g.strokeStyle = s; g.lineCap = 'round';
    if (b.pattern === 'stripe') { g.save(); g.translate(M, M); g.rotate(-.62); g.fillRect(-W, 26, W * 2, 62); g.fillRect(-W, 104, W * 2, 16); g.restore(); }
    else if (b.pattern === 'split') { g.beginPath(); g.moveTo(M + 46, 0); g.lineTo(M - 46, W); g.lineTo(W, W); g.lineTo(W, 0); g.fill(); }
    else if (b.pattern === 'rings') { g.lineWidth = 17; for (const r of [70, 125, 180, 235]) { g.beginPath(); g.arc(M, M + 30, r, 0, 7); g.stroke(); } }
    else if (b.pattern === 'wave') { g.lineWidth = 20; for (let k = 0; k < 4; k++) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, 300 + k * 48 + Math.sin(x / 42 + k * .5) * 20); g.stroke(); } }
    else if (b.pattern === 'glassLines') { g.lineWidth = 9; for (const k of [-190, -110, -30, 50, 130]) { g.beginPath(); g.moveTo(M + k, W); g.lineTo(M + k + 120, M + 10); g.lineTo(M + k - 20, 0); g.stroke(); } }
    const st = b.sticker; if (st && st !== 'none') {
      g.save(); g.translate(M, M - 92); g.scale(1.5, 1.5); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath();
      if (st === 'ball') { g.arc(0, 0, 27, 0, 7); g.fillStyle = '#d8ff3e'; g.fill(); g.beginPath(); g.arc(-30, 0, 25, -.85, .85); g.moveTo(14, 18); g.arc(30, 0, 25, 2.3, 3.98); g.stroke(); }
      else if (st === 'bolt') { g.moveTo(8, -34); g.lineTo(-18, 6); g.lineTo(-2, 6); g.lineTo(-9, 34); g.lineTo(19, -8); g.lineTo(3, -8); g.closePath(); g.fillStyle = '#ffd23e'; g.fill(); }
      else if (st === 'star') { for (let i = 0; i < 10; i++) { const r = i % 2 ? 13 : 31, t = i * Math.PI / 5 - Math.PI / 2; g.lineTo(r * Math.cos(t), r * Math.sin(t)); } g.closePath(); g.fillStyle = '#ffd23e'; g.fill(); }
      else if (st === 'crown') { g.moveTo(-30, 22); g.lineTo(-34, -16); g.lineTo(-15, 2); g.lineTo(0, -26); g.lineTo(15, 2); g.lineTo(34, -16); g.lineTo(30, 22); g.closePath(); g.fillStyle = '#ffd23e'; g.fill(); }
      else if (st === 'crab') { g.fillStyle = '#ff6a4d'; g.strokeStyle = '#ff6a4d'; g.ellipse(0, 5, 23, 15, 0, 0, 7); g.fill(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 18, -2); g.lineTo(s * 31, -14); g.stroke(); g.beginPath(); g.arc(s * 32, -21, 9, 0, 7); g.fill(); for (const k of [0, 1, 2]) { g.beginPath(); g.moveTo(s * 15, 12 + k * 3); g.lineTo(s * (30 - k * 4), 19 + k * 6); g.stroke(); } g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 8, -10, 5, 0, 7); g.fill(); g.fillStyle = '#ff6a4d'; } }
      g.restore();
    }
  });
}

// ---- sound: every file is synthesised by sounds/build.py. Placed in space, so ears can follow the ball behind you
let ctx = null, master = null, volume = 1; const files = {}, loops = {};
const NAMES = 'bounce1 bounce2 bounce3 hit1 hit2 hit3 frame glass1 glass2 mesh net step1 step2 step3 slide whoosh clap cheer ooh crowd sea city hall tap good perfect wrong game win star drop'.split(' ');
export function wake() {
  try {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createDynamicsCompressor(); master.threshold.value = -14; const g = ctx.createGain(); master.gain_ = g; master.connect(g); g.connect(ctx.destination); g.gain.value = volume;
      for (const n of NAMES) fetch(`sounds/${n}.wav`).then(r => r.arrayBuffer()).then(b => ctx.decodeAudioData(b)).then(b => { files[n] = b; if (loops[n] && !loops[n].node) startLoop(n); }).catch(() => {});
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  } catch { ctx = null; }
}
export function setVolume(v) { volume = v; if (master) master.gain_.gain.value = v; }
export function sound(name, gain = 1, at = null, rate = 1) {
  const b = files[name]; if (!ctx || !b || ctx.state !== 'running' || volume === 0 || gain < .01) return;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g);
  if (at) { const p = ctx.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 3; p.rolloffFactor = .7; if (p.positionX) { p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z; } else p.setPosition(at.x, at.y, at.z); g.connect(p); p.connect(master); } else g.connect(master);
  s.start();
}
export function listen(camera) {
  if (!ctx) return; const l = ctx.listener, p = camera.position, f = v3(0, 0, -1).applyQuaternion(camera.quaternion), u = v3(0, 1, 0).applyQuaternion(camera.quaternion);
  if (l.positionX) { l.positionX.value = p.x; l.positionY.value = p.y; l.positionZ.value = p.z; l.forwardX.value = f.x; l.forwardY.value = f.y; l.forwardZ.value = f.z; l.upX.value = u.x; l.upY.value = u.y; l.upZ.value = u.z; } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, u.x, u.y, u.z); }
}
function startLoop(n) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = files[n]; s.loop = true; g.gain.value = 0; g.gain.linearRampToValueAtTime(loops[n].gain, ctx.currentTime + 1.5); s.connect(g); g.connect(master); s.start(); loops[n].node = s; loops[n].g = g; }
export function ambience(list) { // { name: gain }
  for (const n in loops) if (!list[n]) { try { loops[n].node?.stop(); } catch {} delete loops[n]; }
  for (const n in list) if (!loops[n]) { loops[n] = { gain: list[n] }; if (ctx && files[n]) startLoop(n); }
}
