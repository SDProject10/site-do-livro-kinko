// Unpacks the Blender models (tools/blender) into geometry: position, normal and aI = (material id, occlusion).
import * as THREE from '../vendor/three.module.min.js';
import { VEHICLES } from './vehicles.js';
import { KIT } from './facades.js';

async function open(m) {
  const raw = Uint8Array.from(atob(m.d), c => c.charCodeAt(0));
  const b = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const [nv, ni] = new Uint32Array(b, 0, 2), I = new Uint32Array(b, 8, ni); let o = 8 + ni * 4;
  const p = new Int16Array(b, o, nv * 3); o += nv * 6; const n = new Int8Array(b, o, nv * 3); o += nv * 3; const a = new Uint8Array(b, o, nv * 2);
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), A = new Uint8Array(nv * 4), k = m.s / 32767;
  for (let i = 0; i < nv; i++) { for (let e = 0; e < 3; e++) { P[i * 3 + e] = p[i + nv * e] * k; N[i * 4 + e] = n[i + nv * e]; } A[i * 4] = a[i]; A[i * 4 + 1] = a[i + nv]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aI', new THREE.BufferAttribute(A, 4)); g.setIndex(new THREE.BufferAttribute(I, 1)); return g;
}
export const CARS = {}, PARTS = {};
// wheelbase: front and rear axle, tyre radius
export const AXLES = { sedan: [-1.38, 1.42, 0.335], suv: [-1.4, 1.43, 0.385], coupe: [-1.3, 1.34, 0.34], van: [-1.55, 1.7, 0.36], truck: [-1.95, 2.05, 0.36], bus: [-2.9, 3, 0.48] };
const pick = (g, f) => { const q = g.clone(), I = g.index.array, A = g.attributes.aI.array, o = []; for (let i = 0; i < I.length; i += 3) if (f(A[I[i] * 4])) o.push(I[i], I[i + 1], I[i + 2]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(o), 1)); return q; };
export async function loadModels() {
  await Promise.all([
    ...Object.entries(VEHICLES).map(async ([k, l]) => {
      const L = await Promise.all(l.map(open)), [a0, a1, r] = AXLES[k];
      for (const g of L) { // which axle, if any, each vertex turns with
        const P = g.attributes.position.array, A = g.attributes.aI.array, W = new Float32Array(P.length / 3);
        for (let i = 0; i < W.length; i++) { const id = A[i * 4]; if (id === 3 || id === 4 || id === 13 || id === 17) for (const [z, s] of [[a0, 1], [a1, 2]]) if (Math.hypot(P[i * 3 + 2] - z, P[i * 3 + 1] - r) < r * 1.03 && Math.abs(P[i * 3]) > 0.45) W[i] = s; }
        g.setAttribute('aW', new THREE.BufferAttribute(W, 1));
      }
      CARS[k] = { near: pick(L[0], i => i !== 2), glass: pick(L[0], i => i === 2), mid: L[1], far: L[2] };
    }),
    ...Object.entries(KIT).map(async ([k, l]) => { const [near, far] = await Promise.all(l.map(open)); PARTS[k] = { near, far }; }),
  ]);
}
