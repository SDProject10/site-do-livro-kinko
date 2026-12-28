// Motion capture playback: a clip is sampled into one quaternion per bone plus a hip offset.
import { BONES, CLIPS, DATA } from './motion.js';
const N = BONES.length, W = N * 4 + 3, FPS = 30; let D = null;
const data = () => { if (!D) { const s = atob(DATA), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); D = new Int16Array(u.buffer); } return D; };
const GRIP = { idle: 0.4, idleB: 0.45, walk: 0.45, walkB: 0.45, walkC: 0.45, jog: 0.75, run: 0.7, roll: 0.35, rollrun: 0.35, land: 0.3, leap: 0.4, backflip: 0.5, sideflip: 0.4, twist: 0.4, butterfly: 0.2, knock: 0.25, getup: 0.3, stagger: 0.25 };
export { BONES, CLIPS };
export const length = n => CLIPS[n].n / FPS;
// nlerp between two rows of quaternions, taking the short way round
function mixQ(o, a, ai, b, bi, w, k = 1) {
  for (let q = 0; q < N * 4; q += 4) { const d = a[ai + q] * b[bi + q] + a[ai + q + 1] * b[bi + q + 1] + a[ai + q + 2] * b[bi + q + 2] + a[ai + q + 3] * b[bi + q + 3], s = d < 0 ? -w : w; let l = 0; for (let e = 0; e < 4; e++) { const v = a[ai + q + e] * (1 - w) + b[bi + q + e] * s; o[q + e] = v; l += v * v; } l = 1 / Math.sqrt(l || 1); for (let e = 0; e < 4; e++) o[q + e] *= l; }
}
// t in seconds; loops wrap, one-shots hold their last frame
export function clip(name, t, id = name) {
  const c = CLIPS[name], d = data(), q = new Float32Array(N * 4), off = [0, 0, 0]; let f = t * FPS;
  if (c.loop) f = ((f % c.n) + c.n) % c.n; else f = Math.max(0, Math.min(c.n - 1.001, f));
  const i = Math.floor(f), j = c.loop ? (i + 1) % c.n : i + 1, w = f - i, a = c.at + i * W, b = c.at + j * W; mixQ(q, d, a, d, b, w);
  for (let e = 0; e < 3; e++) off[e] = (d[a + N * 4 + e] * (1 - w) + d[b + N * 4 + e] * w) / 16000;
  return { q, off, id, grip: GRIP[name] ?? 1 };
}
export function mix(a, b, w, id) { const q = new Float32Array(N * 4); mixQ(q, a.q, 0, b.q, 0, w); return { q, off: a.off.map((v, i) => v * (1 - w) + b.off[i] * w), id, grip: a.grip * (1 - w) + b.grip * w }; }
// walking, jogging and running in step with each other; s = speed in m/s, o.ph = where we are in the stride
const GAIT = [['walk', 1.3], ['jog', 3.6], ['run', 6.4]];
export function gait(o, s, dt, walk = 'walk') {
  let i = s < GAIT[1][1] ? 0 : 1; const lo = GAIT[i], hi = GAIT[i + 1], w = Math.max(0, Math.min(1, (s - lo[1]) / (hi[1] - lo[1]))), A = i ? lo[0] : walk, B = hi[0], dist = CLIPS[A].dist * (1 - w) + CLIPS[B].dist * w;
  o.stride = ((o.stride || 0) + dt * Math.min(2.5, s / (dist * (1 + Math.max(0, s - 7) * 0.045)))) % 1; const P = n => clip(n, o.stride * length(n));
  return mix(P(A), P(B), w, 'gait');
}
// a strike timed so that the fist or foot lands exactly at `hit`
export function strike(name, t, hit, before = 1.55, after = 1.15) { const h = CLIPS[name].hit; return clip(name, t < hit ? h - (hit - t) * before : h + (t - hit) * after); }
