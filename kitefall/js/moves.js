// Motion capture playback: a clip is sampled into one quaternion per bone plus a hip offset.
import { BONES, CLIPS, DATA } from './motion.js';
const N = BONES.length, W = N * 4 + 3, FPS = 30; let D = null;
const data = () => { if (!D) { const s = atob(DATA), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); D = new Int16Array(u.buffer); for (const n of ['backflip', 'sideflip', 'twist', 'butterfly']) clean(D, CLIPS[n]); } return D; };
// The recorded flips have broken frames (ankles and thighs that snap right round and back). Joints that turn faster than
// a body can are bridged from their good neighbours, then the whole flip is softened a little; ankles just stay pointed.
function clean(D, c) {
  const n = c.n, Q = new Float32Array(4), at = (f, b) => c.at + f * W + b * 4, dot = (i, j) => D[i] * D[j] + D[i + 1] * D[j + 1] + D[i + 2] * D[j + 2] + D[i + 3] * D[j + 3];
  const put = (o, i, wi, j, wj, k = i, wk = 0) => { const s = dot(i, j) < 0 ? -wj : wj, r = dot(i, k) < 0 ? -wk : wk; let l = 0; for (let e = 0; e < 4; e++) { Q[e] = D[i + e] * wi + D[j + e] * s + D[k + e] * r; l += Q[e] * Q[e]; } l = 32767 / Math.sqrt(l || 1); for (let e = 0; e < 4; e++) o[e] = Math.round(Q[e] * l); };
  const T = new Int16Array(n * 4);
  for (let b = 0; b < N; b++) {
    if (/^ft/.test(BONES[b])) { const a = Math.round(Math.sin(0.28) * 32767), w = Math.round(Math.cos(0.28) * 32767); for (let f = 0; f < n; f++) { const i = at(f, b); D[i] = a; D[i + 1] = D[i + 2] = 0; D[i + 3] = w; } continue; }
    for (let p = 0; p < (b ? 4 : 1); p++) { for (let f = 0; f < n; f++) { const o = T.subarray(f * 4, f * 4 + 4), i = at(f, b); if (f && f < n - 1) put(o, i, 0.4, at(f - 1, b), 0.3, at(f + 1, b), 0.3); else o.set(D.subarray(i, i + 4)); } for (let f = 0; f < n; f++) D.set(T.subarray(f * 4, f * 4 + 4), at(f, b)); }
    let bad = 1; for (let g = 0; bad && g < 40; g++) { bad = 0; for (let f = 1; f < n; f++) { const d = Math.min(1, Math.abs(dot(at(f, b), at(f - 1, b))) / 32767 / 32767); if (Math.acos(d) * 2 > 0.7) { bad = 1; for (const k of [f - 1, f]) if (k && k < n - 1) { put(T, at(k - 1, b), 0.5, at(k + 1, b), 0.5); D.set(T.subarray(0, 4), at(k, b)); } } } }
  }
}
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
