import * as THREE from '../vendor/three.module.min.js';
import { std } from './gfx.js';

// hills behind the far shore, three ridges deep, so the horizon is never a straight line
export function buildHills(group) {
  const P2 = [], I = [], C2 = []; let o = 0; const n = 220;
  [[2280, 60, 0x5d6b52], [2420, 130, 0x566a66], [2560, 215, 0x5c6f7c]].forEach(([r, top, col], L) => { const c = new THREE.Color(col); for (let i = 0; i <= n; i++) { const a = i / n * 6.28319, w = Math.sin(a * 3 + L * 2) * 0.5 + Math.sin(a * 7 + L * 5) * 0.3 + Math.sin(a * 17 + L) * 0.13 + Math.sin(a * 41 + L * 3) * 0.06, y = top * (0.55 + 0.45 * w); for (const [k, yy] of [[0, -4], [60, Math.max(6, y)]]) { P2.push(Math.cos(a) * (r + k) * 1.04, yy, Math.sin(a) * (r + k)); C2.push(c.r, c.g, c.b); } if (i < n) I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); o += 2; } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C2, 3)); g.setIndex(I); g.computeVertexNormals();
  const m = new THREE.Mesh(g, std({ vertexColors: true, roughness: 1, side: THREE.DoubleSide }, { color: 'diffuseColor.rgb*=.75+.5*fbm(wPos.xy*.03+wPos.z*.02);' })); m.frustumCulled = false; group.add(m);
}
