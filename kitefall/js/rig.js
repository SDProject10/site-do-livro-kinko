// People, sculpted in code: a distance field turned into a skinned mesh, painted in the shader.
import * as THREE from '../vendor/three.module.min.js';
import { std, merge, box, cyl, U } from './gfx.js';

// joint: [parent, x, y, z] in the bind pose (arms out, facing +z)
export const J = {
  hips: [null, 0, 0.98, 0], spine: ['hips', 0, 1.1, 0], chest: ['spine', 0, 1.27, 0], neck: ['chest', 0, 1.5, -0.01], head: ['neck', 0, 1.59, 0.01],
  uaL: ['chest', 0.175, 1.435, -0.01], faL: ['uaL', 0.455, 1.435, -0.01], haL: ['faL', 0.7, 1.435, -0.01],
  uaR: ['chest', -0.175, 1.435, -0.01], faR: ['uaR', -0.455, 1.435, -0.01], haR: ['faR', -0.7, 1.435, -0.01],
  thL: ['hips', 0.1, 0.93, 0], shL: ['thL', 0.105, 0.5, 0.01], ftL: ['shL', 0.105, 0.09, -0.015],
  thR: ['hips', -0.1, 0.93, 0], shR: ['thR', -0.105, 0.5, 0.01], ftR: ['shR', -0.105, 0.09, -0.015],
};
export const NAMES = Object.keys(J);

function prims(b) {
  // [bone, ax,ay,az, bx,by,bz, ra, rb, flattenZ]
  const m = b.muscle ?? 1, w = b.wide ?? 1, P = [
    ['hips', -0.055, 0.97, 0, 0.055, 0.97, 0, 0.115 * w, 0.115 * w], ['spine', 0, 1.06, 0.005, 0, 1.2, 0.01, 0.112 * w, 0.122 * w],
    ['chest', -0.07 * w, 1.33, 0, 0.07 * w, 1.33, 0, 0.125 * m, 0.125 * m], ['chest', -0.1 * w, 1.42, -0.015, 0.1 * w, 1.42, -0.015, 0.078 * m, 0.078 * m],
    ['neck', 0, 1.46, -0.01, 0, 1.58, 0.005, 0.058 * m, 0.052],
    ['head', 0, 1.675, 0.005, 0, 1.7, -0.005, 0.098, 0.104], ['head', 0, 1.62, 0.035, 0, 1.64, 0.03, 0.062, 0.075],
  ];
  for (const [s, k] of [[1, 'L'], [-1, 'R']]) P.push(
    ['ua' + k, s * 0.185, 1.435, -0.01, s * 0.24, 1.435, -0.01, 0.073 * m, 0.064 * m], ['ua' + k, s * 0.24, 1.435, -0.005, s * 0.44, 1.435, -0.01, 0.058 * m, 0.043 * m],
    ['fa' + k, s * 0.455, 1.435, -0.01, s * 0.55, 1.435, -0.01, 0.044 * m, 0.05 * m], ['fa' + k, s * 0.55, 1.435, -0.01, s * 0.7, 1.435, -0.01, 0.05 * m, 0.032],
    ['ha' + k, s * 0.71, 1.435, -0.01, s * 0.775, 1.432, 0, 0.037, 0.039], ['ha' + k, s * 0.78, 1.43, 0, s * 0.845, 1.42, 0.005, 0.034, 0.024], ['ha' + k, s * 0.74, 1.43, 0.03, s * 0.785, 1.425, 0.062, 0.018, 0.015],
    ['th' + k, s * 0.1, 0.92, 0, s * 0.105, 0.72, 0.012, 0.098 * m, 0.083 * m], ['th' + k, s * 0.105, 0.72, 0.012, s * 0.105, 0.5, 0.01, 0.083 * m, 0.057],
    ['sh' + k, s * 0.105, 0.5, 0.012, s * 0.105, 0.37, -0.018, 0.058, 0.063 * m], ['sh' + k, s * 0.105, 0.37, -0.018, s * 0.105, 0.1, -0.015, 0.063 * m, 0.04],
    ['ft' + k, s * 0.105, 0.065, -0.045, s * 0.108, 0.045, 0.06, 0.05, 0.045], ['ft' + k, s * 0.108, 0.045, 0.06, s * 0.112, 0.034, 0.145, 0.045, 0.034]);
  return P;
}
function dCone(p, x, y, z) {
  const ax = p[1], ay = p[2], az = p[3], bx = p[4] - ax, by = p[5] - ay, bz = p[6] - az;
  const px = x - ax, py = y - ay, pz = z - az, L = bx * bx + by * by + bz * bz;
  const t = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (L || 1)));
  return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (p[7] + (p[8] - p[7]) * t);
}

const cache = {};
export function bodyGeometry(name, b = {}, h = 0.014) {
  if (cache[name]) return cache[name];
  const P = prims(b), k = 0.034;
  const f = (x, y, z) => { let d = 1; for (const p of P) { const e = dCone(p, x, y, z), q = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - q * q * k * 0.25; } return d; };
  const x0 = -0.92, y0 = -0.03, z0 = -0.2, nx = Math.ceil(1.84 / h), ny = Math.ceil(1.87 / h), nz = Math.ceil(0.42 / h);
  const F = new Float32Array((nx + 1) * (ny + 1) * (nz + 1)), at = (i, j, l) => i + (nx + 1) * (j + (ny + 1) * l);
  // coarse skip: distance is Lipschitz, so whole columns far from the body are cheap
  for (let l = 0; l <= nz; l++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx;) {
    const d = f(x0 + i * h, y0 + j * h, z0 + l * h), n = Math.max(1, Math.floor(d / h) - 1);
    for (let q = 0; q < n && i <= nx; q++, i++) F[at(i, j, l)] = q ? Math.max(h, d - q * h) : d;
  }
  const idx = new Int32Array(F.length).fill(-1), V = [], I = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  for (let l = 0; l < nz; l++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = []; let m = 0; for (let q = 0; q < 8; q++) { c[q] = F[at(i + (q & 1), j + ((q >> 1) & 1), l + (q >> 2))]; if (c[q] < 0) m |= 1 << q; }
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, n = 0;
    for (const [a, e] of E) if ((c[a] < 0) !== (c[e] < 0)) { const t = c[a] / (c[a] - c[e]); x += (a & 1) + ((e & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((e >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((e >> 2) - (a >> 2)) * t; n++; }
    idx[at(i, j, l)] = V.length / 3; V.push(x0 + (i + x / n) * h, y0 + (j + y / n) * h, z0 + (l + z / n) * h);
  }
  for (let l = 1; l < nz; l++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
    const s = F[at(i, j, l)] < 0, quad = (a, b2, c, d, fl) => { if (a < 0 || b2 < 0 || c < 0 || d < 0) return; fl ? I.push(a, b2, c, a, c, d) : I.push(a, c, b2, a, d, c); };
    if (s !== F[at(i + 1, j, l)] < 0) quad(idx[at(i, j - 1, l - 1)], idx[at(i, j, l - 1)], idx[at(i, j, l)], idx[at(i, j - 1, l)], s);
    if (s !== F[at(i, j + 1, l)] < 0) quad(idx[at(i - 1, j, l - 1)], idx[at(i - 1, j, l)], idx[at(i, j, l)], idx[at(i, j, l - 1)], s);
    if (s !== F[at(i, j, l + 1)] < 0) quad(idx[at(i - 1, j - 1, l)], idx[at(i, j - 1, l)], idx[at(i, j, l)], idx[at(i - 1, j, l)], s);
  }
  const n = V.length / 3, N = new Float32Array(V.length), SI = new Uint16Array(n * 4), SW = new Float32Array(n * 4), e = 0.004;
  for (let i = 0; i < n; i++) {
    const x = V[i * 3], y = V[i * 3 + 1], z = V[i * 3 + 2];
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e), gl = Math.hypot(gx, gy, gz) || 1;
    N.set([gx / gl, gy / gl, gz / gl], i * 3);
    const W = {}; for (const p of P) { const w = Math.exp(-Math.max(0, dCone(p, x, y, z) + 0.004) / 0.021); W[p[0]] = Math.max(W[p[0]] || 0, w); }
    // keep the two legs, and arms and ribs, from tugging on each other
    if (x > 0.012) { W.thR = W.shR = W.ftR = 0; } else if (x < -0.012) { W.thL = W.shL = W.ftL = 0; }
    const top = Object.entries(W).filter(a => a[1] > 0).sort((a, c) => c[1] - a[1]).slice(0, 4), s = top.reduce((a, c) => a + c[1], 0) || 1;
    top.forEach(([bn, w], q) => { SI[i * 4 + q] = NAMES.indexOf(bn); SW[i * 4 + q] = w / s; });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4)); g.setIndex(I);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2);
  return (cache[name] = g);
}

const PAINT = {
  vsHead: 'varying vec3 vB;varying vec3 vBN;\n', vs: 'vB=position;vBN=normal;',
  fsHead: /* glsl */`varying vec3 vB;varying vec3 vBN;uniform vec3 c0,c1,c2,c3,c4;uniform float kind,flash,wrap;float sR;vec3 sE;float sM;
  float ln(float d,float w){float a=fwidth(d);return smoothstep(w+a,w-a,abs(d));}`,
};
// kind 0: Kite's flight suit. kind 1+: the Magpies.
const paint = u => ({
  ...PAINT, uniforms: u,
  color: /* glsl */`{
    vec3 b=vB;float ax=abs(b.x);sR=.72;sE=vec3(0);sM=0.;vec3 c;
    bool arm=ax>.2&&b.y>1.3;bool leg=b.y<.93&&!arm;bool head=b.y>1.545&&ax<.16;
    float seam=0.;
    if(kind<.5){
      c=c0;                                                       // jacket
      float yoke=1.36+.05*cos(ax*14.);if(b.y>yoke&&!head)c=c1;     // shoulder yoke
      if(!arm&&!head&&b.y>.93){float side=smoothstep(.0,.004,ax-(.088+(b.y-1.05)*.12));c=mix(c,c2,side*step(b.y,yoke));seam=max(seam,ln(ax-(.088+(b.y-1.05)*.12),.0025));
        if(b.z>0.)seam=max(seam,ln(b.x,.0025));}
      if(arm){c=ax<.36?c1:c0;if(ax>.36&&ax<.375)c=c3;if(ax>.52){c=c2;}seam=max(seam,ln(ax-.36,.003)+ln(ax-.52,.003)+ln(ax-.44,.002));if(ax>.7)c=c2*.55;}
      if(leg){c=c2;float st=ax-.15+.0*b.y;if(b.y>.42&&ax>.142&&abs(b.z)<.022)c=c1;if(b.y<.4){c=c0*.95;if(b.y<.385&&b.y>.36)c=c1;if(b.y<.06)c=c2*.4;}seam=max(seam,ln(b.y-.4,.003)+ln(b.y-.62,.002));
        if(b.y>.46&&b.y<.58&&b.z>.02){vec2 q=abs(vec2(ax-.105,(b.y-.52)*.8));if(q.x+q.y<.045)c=c0;}}
      if(b.y>.93&&b.y<.985&&!arm){c=c2*.4;sR=.4;}
      if(head){c=c0;sR=.32;float v=length(vec2(b.x*.86,(b.y-1.665)*1.12));                 // helmet with one wide curved visor
        if(b.z>.02&&b.y>1.6+ax*.18&&b.y<1.735-ax*ax*2.2){c=c3*.2;sR=.05;sM=.6;sE=c3*.25*smoothstep(1.62,1.73,b.y);}
        if(ln(b.y-(1.735-ax*ax*2.2),.005)>.1&&b.z>.02||ln(b.y-(1.6+ax*.18),.005)>.1&&b.z>.02)c=c2*.4;
        if(ax<.017&&b.z<.03)c=c1;if(b.y<1.585)c=c2;}
      // the kite: a diamond with a cross spar, on chest and back
      vec2 e=vec2(b.x,b.y-(b.z>0.?1.285:1.29));float sc=b.z>0.?1.:1.75;e/=sc;e.y+=.012;float dm=ax/sc*(e.y>0.?1.45:.78)+abs(e.y)*(e.y>0.?1.:.72)-.062;
      if(!arm&&!head&&dm<0.&&abs(b.z)>.03){float in_=step(dm,-.012);c=mix(c2*.35,c3,in_);float sp=max(ln(e.x,.0035),ln(e.y-.012,.0035));c=mix(c,c2*.35,sp);sE+=c3*.5*in_*(1.-sp)*(.5+uNight);}
    }else{
      c=c0;sR=.8;if(leg){c=c2;if(b.y<.26){c=c2*.35;sR=.5;}}
      if(!arm&&!head&&b.y>.93){if(ax<.03+.12*(b.y-1.0)&&b.z>0.)c=c1;if(b.y<1.02)c=c2*.4;}
      if(arm){if(ax>.3&&ax<.33||ax>.35&&ax<.365)c=c1;if(ax>.69){c=c2*.4;}}
      if(head){c=c4;if(b.y>1.69+b.z*.25){c=c0*.6;}                                         // cap, bare face, striped neckerchief
        if(b.y<1.655&&b.z>-.06){c=mix(c3,c1,step(.5,fract((b.x+b.y)*24.)));}
        else if(b.z>.05&&b.y<1.69){float ey=length(vec2((ax-.036)*1.,(b.y-1.675)*1.8));if(ey<.013)c=vec3(.9);if(ey<.0065)c=vec3(.03);if(abs(b.y-1.69)<.004&&ax>.018&&ax<.055)c=vec3(.08);}}
      if(kind>1.5&&!head&&!arm&&b.y>1.05&&b.z<0.)c=mix(c,c1,step(.5,fract(b.y*9.)));
    }
    float wv=sin(b.x*900.)*sin(b.y*900.);float D=length(wPos-wCam);
    c*=1.+wv*.07*exp(-D*.35);c*=1.-.45*clamp(seam,0.,1.);
    if(wrap>0.){float w=step(.62,sin((b.y*46.+b.x*13.+sin(b.z*30.))*1.));if(b.y<wrap*1.7&&b.y>.3){c=mix(c,c1*0.+vec3(.95,.86,.66),w);sE+=vec3(.9,.6,.25)*w*.35;}}
    diffuseColor.rgb=c;sE+=vec3(1.,.95,.85)*flash;}`,
  rough: 'roughnessFactor=sR;', metal: 'metalnessFactor=sM;',
  emissive: `totalEmissiveRadiance+=sE;{float rim=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.);totalEmissiveRadiance+=rim*(diffuseColor.rgb*.35+.02)*mix(uFogSun,uFogCol,uNight*.5)*.8;}`,
});

export const SUITS = {
  dawn: { name: 'Dawn flight', c: [0xe9e2d2, 0xe08a2c, 0x1f4a52, 0xffa43c, 0xffffff], scarf: 0xe2552b },
  harbour: { name: 'Harbour watch', c: [0x2c4a5e, 0xd8cfa8, 0x18242e, 0x8fe3d4, 0xffffff], scarf: 0xe8dcae },
  ember: { name: 'Foundry', c: [0x4a3a34, 0xc9502a, 0x231c1b, 0xff7a38, 0xffffff], scarf: 0xf0b13c },
  frost: { name: 'First frost', c: [0xdfe9ec, 0x6f98a8, 0x3a4450, 0xbdf2ff, 0xffffff], scarf: 0x3f7f93 },
};
export const GANG = [
  { c: [0x2f3138, 0xe9e6dd, 0x4d4a48, 0xf2f0ea, 0xb98564], kind: 1 }, { c: [0xd9d4c6, 0x2a2c33, 0x34363d, 0x24262c, 0x7d5238], kind: 1 },
  { c: [0x3c5a5e, 0xefe9da, 0x2b2c30, 0xf2f0ea, 0xd3a07c], kind: 2 }, { c: [0x26272c, 0xc7a13e, 0x3a3532, 0xc7a13e, 0x9a6a4b], kind: 2 },
];

export class Figure {
  constructor(scene, { geo, palette, kind = 0, scale = 1 }) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); scene.add(this.root);
    this.b = {}; const bones = [];
    for (const n of NAMES) { const [p, x, y, z] = J[n], b = new THREE.Bone(), q = p ? J[p] : null; b.position.set(x - (q ? q[1] : 0), y - (q ? q[2] : 0), z - (q ? q[3] : 0)); b.name = n; this.b[n] = b; bones.push(b); if (p) this.b[p].add(b); }
    this.u = { c0: { value: new THREE.Color() }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() }, c3: { value: new THREE.Color() }, c4: { value: new THREE.Color() }, kind: { value: kind }, flash: { value: 0 }, wrap: { value: 0 } };
    this.colors(palette);
    this.mesh = new THREE.SkinnedMesh(geo, std({ color: 0xffffff }, paint(this.u)));
    this.body.position.y = -0.98; this.pivot = new THREE.Group(); this.root.remove(this.body); this.root.add(this.pivot); this.pivot.add(this.body);
    this.body.add(this.b.hips); this.body.add(this.mesh); this.body.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(bones)); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.root.scale.setScalar(scale); this.scale = scale; this.hipY = J.hips[2];
    this.tq = {}; for (const n of NAMES) this.tq[n] = new THREE.Quaternion();
    this.hipOff = new THREE.Vector3(); this.k = 14;
  }
  colors(p) { p.forEach((c, i) => this.u['c' + i].value.set(c)); }
  // pose: { bone: [x,y,z] } in radians; anything absent goes to rest
  pose(p, dt, k = this.k) {
    const a = 1 - Math.exp(-dt * k);
    for (const n of NAMES) { const e = p[n]; this.tq[n].setFromEuler(EU.set(e ? e[0] : 0, e ? e[1] : 0, e ? e[2] : 0)); this.b[n].quaternion.slerp(this.tq[n], a); }
    const h = p.off || Z3; this.hipOff.lerp(TV.set(h[0], h[1], h[2]), a);
    this.b.hips.position.set(this.hipOff.x, this.hipY + this.hipOff.y, this.hipOff.z);
  }
  // point an arm (or leg) straight at a world position
  aim(up, lo, target, w = 1) {
    const b = this.b[up], par = b.parent; par.updateWorldMatrix(true, false);
    b.getWorldPosition(TV); const d = TV2.copy(target).sub(TV).normalize(); par.getWorldQuaternion(QA).invert(); d.applyQuaternion(QA);
    QB.setFromUnitVectors(up[2] === 'L' ? XP : XN, d); b.quaternion.slerp(QB, w); this.b[lo].quaternion.slerp(QI, w * 0.85);
  }
  dispose() { this.root.removeFromParent(); this.mesh.material.dispose(); this.mesh.skeleton.dispose(); }
}
const EU = new THREE.Euler(), Z3 = [0, 0, 0], TV = new THREE.Vector3(), TV2 = new THREE.Vector3(), QA = new THREE.Quaternion(), QB = new THREE.Quaternion(), QI = new THREE.Quaternion(), XP = new THREE.Vector3(1, 0, 0), XN = new THREE.Vector3(-1, 0, 0);

/* ---------- poses ---------- */
const sym = (o) => { // L given, R mirrored
  const r = { ...o }; for (const n of ['ua', 'fa', 'ha', 'th', 'sh', 'ft']) if (o[n]) { const [x, y, z] = o[n]; r[n + 'L'] = [x, y, z]; r[n + 'R'] = [x, -y, -z]; delete r[n]; } return r;
};
export const POSE = {
  idle: t => { const s = Math.sin(t * 1.7) * 0.025; return sym({ off: [0, -0.025 + s * 0.3, 0], hips: [0, 0.12, 0], spine: [0.05 + s, 0, 0], chest: [0.02 + s, -0.08, 0], head: [-0.03, 0.02, 0], ua: [0.08, 0, -1.33], fa: [0, -0.38, 0], th: [-0.1, 0, 0.09], sh: [0.18, 0, 0], ft: [-0.08, 0, 0] }); },
  run: (ph, k) => { // k: 0 jog, 1 sprint
    const s = Math.sin(ph), c = Math.cos(ph), A = 0.55 + 0.42 * k, p = {};
    const leg = (q, qc) => { const th = -q * A - 0.24 * (1 + k * 0.5), lift = Math.max(0, qc); return [[th, 0, 0], [0.3 + lift * (1.15 + 0.55 * k) + Math.max(0, -q) * 0.35, 0, 0], [0.1 - lift * 0.1 + Math.max(0, -q) * 0.35, 0, 0]]; };
    [p.thL, p.shL, p.ftL] = leg(s, c); [p.thR, p.shR, p.ftR] = leg(-s, -c);
    p.hips = [0.16 + 0.24 * k, -s * 0.12, 0]; p.spine = [0.08, s * 0.1, 0]; p.chest = [0.06, s * 0.2, 0]; p.head = [-0.22 - 0.2 * k, -s * 0.14, 0];
    p.uaL = [s * (0.7 + 0.5 * k), 0, -1.26]; p.uaR = [-s * (0.7 + 0.5 * k), 0, 1.26]; p.faL = [0, -1.25 - 0.3 * s, 0]; p.faR = [0, 1.25 - 0.3 * s, 0];
    p.off = [0, -0.05 + Math.abs(c) * 0.055 * (1 + k) - 0.03 * k, 0]; return p;
  },
  jump: sym({ hips: [0.05, 0, 0], spine: [-0.1, 0, 0], chest: [-0.12, 0, 0], head: [0.05, 0, 0], ua: [-0.3, 0, 0.2], fa: [0, -0.5, 0], thL: [-1.15, 0, 0.05], shL: [1.5, 0, 0], thR: [0.15, 0, -0.05], shR: [0.55, 0, 0], ftR: [0.6, 0, 0], ftL: [0.3, 0, 0] }),
  fall: t => sym({ hips: [0.1, 0, 0], spine: [-0.08, 0, 0], chest: [-0.12, 0, 0], head: [0.24, 0, 0], ua: [-0.18 + Math.sin(t * 7) * 0.07, 0.1, 0.32 + Math.sin(t * 9) * 0.06], fa: [0, -0.55, 0.1], thL: [-0.75 + Math.sin(t * 5) * 0.08, 0, 0.2], shL: [1.25, 0, 0], thR: [0.0, 0, -0.16], shR: [0.75, 0, 0], ftL: [0.45, 0, 0], ftR: [0.6, 0, 0] }),
  dive: t => sym({ spine: [-0.06, 0, 0], chest: [-0.1, 0, 0], head: [-0.35, 0, 0], ua: [0.42, 0, -1.2 + Math.sin(t * 13) * 0.02], fa: [0, -0.06, 0], th: [0.06, 0, 0.05], shL: [0.12, 0, 0], shR: [0.35, 0, 0], ft: [0.85, 0, 0] }),
  // u: -1 start of the arc, 0 bottom, 1 top
  swing: (u, h, t) => {
    const L = h > 0 ? 'L' : 'R', O = h > 0 ? 'R' : 'L', m = h > 0 ? 1 : -1, up = Math.max(0, u), dn = Math.max(0, -u), p = {};
    p.hips = [-0.12 + up * -0.45 + dn * 0.3, m * 0.2, 0]; p.spine = [-0.1 + dn * -0.12 + up * 0.22, m * 0.08, 0]; p.chest = [-0.14, m * 0.14, 0]; p.head = [0.18 - up * 0.3, -m * 0.25, 0];
    p['ua' + O] = [0.35 + dn * 0.3 - up * 0.9, 0, m * (0.85 - up * 0.35)]; p['fa' + O] = [0, m * (0.55 + up * 0.3), 0]; p['ua' + L] = [0, 0, m * 1.3];
    p['th' + L] = [0.42 - up * 1.75 - Math.sin(t * 3) * 0.04, 0, m * 0.06]; p['sh' + L] = [0.65 + dn * 0.45 - up * 0.35, 0, 0];
    p['th' + O] = [-0.35 - up * 0.95 + dn * 0.75, 0, -m * 0.08]; p['sh' + O] = [1.35 - up * 0.45 - dn * 0.2, 0, 0]; p.ftL = p.ftR = [0.65, 0, 0]; return p;
  },
  zip: sym({ hips: [0.5, 0, 0], spine: [-0.15, 0, 0], chest: [-0.2, 0, 0], head: [-0.5, 0, 0], ua: [0.95, 0, -0.5], fa: [0, -0.35, 0], thL: [-0.6, 0, 0.05], shL: [1.6, 0, 0], thR: [0.55, 0, -0.05], shR: [0.4, 0, 0], ft: [0.7, 0, 0] }),
  pull: sym({ hips: [0.85, 0, 0], spine: [-0.1, 0, 0], chest: [-0.1, 0, 0], head: [-0.75, 0, 0], ua: [-2.1, 0, -1.0], fa: [0, -0.15, 0], thL: [-0.4, 0, 0.05], shL: [1.2, 0, 0], thR: [0.35, 0, -0.05], shR: [0.35, 0, 0], ft: [0.7, 0, 0] }),
  launch: sym({ hips: [0.1, 0, 0], spine: [-0.25, 0, 0], chest: [-0.3, 0, 0], head: [0.2, 0, 0], ua: [0.65, 0, -0.35], fa: [0, -0.15, 0], thL: [-1.35, 0, 0], shL: [1.75, 0, 0], thR: [0.35, 0, 0], shR: [0.12, 0, 0], ft: [0.75, 0, 0] }),
  perch: t => sym({ off: [0, -0.5, -0.05], hips: [0.42, 0, 0], spine: [0.22, 0, 0], chest: [0.12, 0, 0], head: [-0.62, Math.sin(t * 0.6) * 0.3, 0], uaL: [-0.75, 0, -1.2], faL: [0, -0.35, 0], uaR: [-0.3, 0, 1.15], faR: [0, 1.5, 0], thL: [-2.2, 0, 0.42], shL: [2.25, 0, 0], thR: [-1.95, 0, -0.38], shR: [2.2, 0, 0], ftL: [-0.45, 0, 0], ftR: [-0.6, 0, 0] }),
  crawl: (ph, mv) => { const s = Math.sin(ph) * mv; return sym({ off: [0, -0.1, 0.05], hips: [0.1, 0, s * 0.12], spine: [-0.1, 0, -s * 0.1], chest: [-0.18, 0, 0], head: [-0.75, 0, 0], uaL: [-0.95, 0, 0.55 + s * 0.45], uaR: [-0.95, 0, -0.55 + s * 0.45], faL: [0, -0.6, 0.3 - s * 0.3], faR: [0, 0.6, -0.3 - s * 0.3], thL: [-1.0 + s * 0.4, 0, 0.95], thR: [-1.0 - s * 0.4, 0, -0.95], shL: [1.65, 0, 0], shR: [1.65, 0, 0], ft: [0.4, 0, 0] }); },
  tuck: sym({ hips: [0.2, 0, 0], spine: [0.55, 0, 0], chest: [0.4, 0, 0], head: [0.4, 0, 0], ua: [-0.95, 0, -0.95], fa: [0, -1.3, 0], th: [-2.15, 0, 0.1], sh: [2.2, 0, 0], ft: [0.4, 0, 0] }),
  star: sym({ spine: [-0.25, 0, 0], chest: [-0.3, 0, 0], head: [0.25, 0, 0], ua: [0, 0.2, 0.3], fa: [0, 0, 0], th: [0, 0, 0.55], sh: [0.15, 0, 0], ft: [0.6, 0, 0] }),
  sail: sym({ spine: [-0.2, 0, 0], chest: [-0.25, 0, 0], head: [-0.4, 0, 0], ua: [0, 0.25, 0], fa: [0, 0, 0], thL: [0.2, 0, 0.12], shL: [0.9, 0, 0], thR: [-0.1, 0, -0.1], shR: [0.2, 0, 0], ft: [0.7, 0, 0] }),
  crouch: sym({ off: [0, -0.4, 0], hips: [0.5, 0, 0], spine: [0.3, 0, 0], chest: [0.1, 0, 0], head: [-0.5, 0, 0], uaL: [0.5, 0, -1.0], uaR: [-0.9, 0, 1.3], fa: [0, -0.3, 0], thL: [-1.75, 0, 0.3], shL: [2, 0, 0], thR: [-0.7, 0, -0.35], shR: [1.9, 0, 0], ft: [-0.2, 0, 0] }),
  guard: t => { const s = Math.sin(t * 5) * 0.03; return sym({ off: [0, -0.1 + s, 0], hips: [0.1, 0.45, 0], spine: [0.12, 0, 0], chest: [0.1, -0.1, 0], head: [-0.1, -0.35, 0], uaL: [-0.95, 0, -0.95], faL: [0, -1.55, 0], uaR: [-0.7, 0, 1.05], faR: [0, 1.95, 0], thL: [-0.55, 0, 0.14], shL: [0.7, 0, 0], thR: [0.15, 0, -0.16], shR: [0.55, 0, 0], ftR: [0.1, 0, 0] }); },
  jabL: sym({ off: [0, -0.1, 0.12], hips: [0.2, -0.35, 0], spine: [0.1, -0.2, 0], chest: [0.05, -0.35, 0], head: [-0.15, 0.6, 0], uaL: [-1.5, 0, -1.45], faL: [0, -0.05, 0], uaR: [-0.4, 0, 1.1], faR: [0, 2, 0], thL: [-0.75, 0, 0.1], shL: [0.75, 0, 0], thR: [0.55, 0, -0.1], shR: [0.35, 0, 0] }),
  crossR: sym({ off: [0, -0.1, 0.14], hips: [0.22, 0.5, 0], spine: [0.1, 0.25, 0], chest: [0.05, 0.4, 0], head: [-0.15, -0.8, 0], uaR: [-1.5, 0, 1.45], faR: [0, 0.05, 0], uaL: [-0.3, 0, -1.1], faL: [0, -2, 0], thR: [-0.7, 0, -0.1], shR: [0.75, 0, 0], thL: [0.5, 0, 0.1], shL: [0.4, 0, 0] }),
  kick: sym({ off: [0, 0.05, 0], hips: [-0.45, 1.1, 0], spine: [-0.1, 0, -0.2], chest: [0, 0, -0.2], head: [0.1, -0.9, 0], uaL: [0, 0, -0.5], uaR: [0.5, 0, 0.7], faL: [0, -1, 0], faR: [0, 1, 0], thL: [-0.4, 0, 1.45], shL: [0.08, 0, 0], ftL: [0.2, 0, 0], thR: [0.1, 0, 0], shR: [0.3, 0, 0] }),
  upper: sym({ off: [0, 0.05, 0.05], hips: [-0.2, 0.6, 0], spine: [-0.2, 0.2, 0], chest: [-0.3, 0.3, 0], head: [0.2, -0.6, 0], uaR: [-2.75, 0, 1.2], faR: [0, 0.4, 0], uaL: [0.6, 0, -1.1], faL: [0, -1.2, 0], thL: [-1.4, 0, 0], shL: [1.8, 0, 0], thR: [0.2, 0, 0], shR: [0.1, 0, 0], ftR: [0.7, 0, 0] }),
  slam: sym({ hips: [0.5, 0, 0], spine: [0.3, 0, 0], chest: [0.3, 0, 0], head: [-0.4, 0, 0], ua: [-1.2, 0, -1.2], fa: [0, -0.3, 0], thL: [-1.7, 0, 0], shL: [1.9, 0, 0], thR: [0.3, 0, 0], shR: [1.2, 0, 0], ft: [0.5, 0, 0] }),
  shoot: h => { const p = POSE.guard(0); p['ua' + (h > 0 ? 'L' : 'R')] = [-1.5, 0, h > 0 ? -1.5 : 1.5]; p['fa' + (h > 0 ? 'L' : 'R')] = [0, 0, 0]; return p; },
  windup: sym({ off: [0, -0.06, -0.06], hips: [-0.05, 0.7, 0], spine: [-0.1, 0.2, 0], chest: [-0.1, 0.4, 0], head: [0.05, -0.9, 0], uaR: [-2.3, 0, 0.6], faR: [0, 1.4, 0], uaL: [-0.9, 0, -1.1], faL: [0, -1.1, 0], thL: [-0.45, 0, 0.12], shL: [0.4, 0, 0], thR: [0.3, 0, -0.12], shR: [0.55, 0, 0] }),
  hitB: sym({ off: [0, -0.05, -0.1], hips: [-0.3, 0.2, 0], spine: [-0.35, 0, 0], chest: [-0.35, 0.3, 0], head: [-0.4, 0.4, 0], ua: [-0.4, 0, -0.5], fa: [0, -0.7, 0], thL: [-0.6, 0, 0.1], shL: [0.5, 0, 0], thR: [0.1, 0, -0.15], shR: [0.6, 0, 0] }),
  lie: sym({ off: [0, 0, 0], spine: [0.05, 0, 0], head: [-0.2, 0.3, 0], uaL: [0, 0, -0.4], uaR: [0, 0, 0.9], fa: [0, -0.5, 0], thL: [-0.35, 0, 0.25], shL: [0.7, 0, 0], thR: [0.05, 0, -0.2], shR: [0.1, 0, 0], ft: [0.4, 0, 0] }),
  wrapped: sym({ spine: [0.1, 0, 0], ua: [0.1, 0, -1.5], fa: [0, -0.2, 0], th: [0, 0, 0.0], sh: [0.05, 0, 0] }),
  aimGun: sym({ off: [0, -0.04, 0], hips: [0, 0.3, 0], chest: [0, -0.15, 0], head: [0, -0.15, 0], uaL: [-1.35, 0, -1.05], faL: [0, -0.5, 0], uaR: [-1.45, 0, 1.45], faR: [0, 0.25, 0], thL: [-0.35, 0, 0.12], shL: [0.4, 0, 0], thR: [0.2, 0, -0.12], shR: [0.35, 0, 0] }),
};

/* ---------- Kite ---------- */
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), mt = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0);
export class Kite extends Figure {
  constructor(scene, suit = 'dawn') {
    super(scene, { geo: bodyGeometry('kite', {}, 0.0125), palette: SUITS[suit].c });
    this.scene = scene;
    const metal = std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }, { vsHead: 'attribute float glow;varying float vG;\n', vs: 'vG=glow;', fsHead: 'varying float vG;', emissive: 'totalEmissiveRadiance+=vColor.rgb*vG*(1.6+2.*uNight);' });
    for (const [s, n] of [[1, 'faL'], [-1, 'faR']]) { // cable spools on the forearms
      const g = merge([{ g: cyl(0.056, 0.052, 0.13, 0, 0, 0, 16).rotateZ(Math.PI / 2), c: 0x2a3336 }, { g: cyl(0.06, 0.06, 0.018, 0, 0.035, 0, 16).rotateZ(Math.PI / 2), c: 0xffb04a, e: 1 }, { g: cyl(0.06, 0.06, 0.012, 0, -0.045, 0, 16).rotateZ(Math.PI / 2), c: 0xb8894a }, { g: cyl(0.026, 0.026, 0.07, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, 0.06, 0), c: 0x8f9a98 }, { g: box(0.06, 0.02, 0.03, 0.05 * s, 0.06, 0), c: 0x2a3336 }]);
      const m = new THREE.Mesh(g, metal); m.position.set(s * 0.17, 0, 0); m.castShadow = true; this.b[n].add(m);
    }
    const belt = new THREE.Mesh(merge([{ g: box(0.06, 0.055, 0.035, 0, 0, 0.125), c: 0xb8894a }, { g: box(0.05, 0.075, 0.075, 0.135, -0.02, 0.02), c: 0x3a3230 }, { g: box(0.05, 0.075, 0.075, -0.135, -0.02, 0.02), c: 0x3a3230 }, { g: box(0.12, 0.07, 0.05, 0, -0.01, -0.125), c: 0x3a3230 }]), metal); belt.castShadow = true; this.b.hips.add(belt);
    // helmet crest and ear cups
    const helm = new THREE.Mesh(merge([{ g: new THREE.TorusGeometry(0.108, 0.011, 6, 20, 2.3).rotateY(Math.PI / 2).rotateX(0.35).translate(0, 0.1, -0.005), c: 0xe08a2c }, { g: cyl(0.036, 0.03, 0.03, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(0.103, 0.075, -0.012), c: 0x2a3336 }, { g: cyl(0.036, 0.03, 0.03, 0, 0, 0, 14).rotateZ(-Math.PI / 2).translate(-0.103, 0.075, -0.012), c: 0x2a3336 }]), metal); helm.castShadow = true; this.b.head.add(helm); this.helm = helm;
    // collar ring
    const col = new THREE.Mesh(new THREE.TorusGeometry(0.079, 0.026, 8, 22).rotateX(Math.PI / 2 - 0.2).scale(1, 0.95, 1), this.scarfM = std({ color: SUITS[suit].scarf, roughness: 0.85, side: THREE.DoubleSide })); col.position.set(0, 0.03, 0.004); col.castShadow = true; this.b.neck.add(col);
    // the scarf: two cloth tails, simulated
    this.tails = [0, 1].map(i => this.makeTail(i));
    this.up = new THREE.Vector3(0, 1, 0); this.fwd = new THREE.Vector3(0, 0, 1); this.ph = 0; this.spin = 0; this.spinA = new THREE.Vector3(1, 0, 0); this.lean = 0;
  }
  setSuit(s) { this.colors(SUITS[s].c); this.scarfM.color.set(SUITS[s].scarf); }
  makeTail(i) {
    const n = 15, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    const I = []; for (let k = 0; k < n - 1; k++) I.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.scarfM); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.scene.add(m);
    return { m, n, p: Array.from({ length: n }, () => new THREE.Vector3()), o: Array.from({ length: n }, () => new THREE.Vector3()), i, seg: i ? 0.075 : 0.092, init: false };
  }
  tail(T, dt, vel, time) {
    this.b.chest.getWorldPosition(v2); const q = this.b.chest.getWorldQuaternion(q1);
    v1.set(T.i ? 0.055 : -0.045, 0.215, -0.095).applyQuaternion(q).add(v2);
    if (!T.init || T.p[0].distanceToSquared(v1) > 100) { T.p.forEach((p, k) => { p.copy(v1); p.y -= k * T.seg; T.o[k].copy(p); }); T.init = true; }
    const steps = 2, h = Math.min(0.02, dt / steps), body = v3.copy(v2).addScaledVector(Yv, 0);
    const sp = vel.length();
    for (let s = 0; s < steps; s++) {
      for (let k = 1; k < T.n; k++) {
        const p = T.p[k], o = T.o[k], u = k / T.n;
        const vx = (p.x - o.x) * 0.965, vy = (p.y - o.y) * 0.965, vz = (p.z - o.z) * 0.965; o.copy(p);
        const fl = Math.sin(time * (9 + sp * 0.25) - k * 0.85 + T.i * 2) * (1.6 + sp * 0.55) * u, fl2 = Math.cos(time * 7.3 - k * 0.6 + T.i) * (1 + sp * 0.28) * u;
        const rx = -vel.z / (sp + 1), rz = vel.x / (sp + 1);
        p.x += vx + (rx * fl + 1.2 * u + Math.sin(time * 2) * 0.8) * h * h; p.y += vy + (-9 + fl2 + (T.i ? 1.5 : 0)) * h * h; p.z += vz + (rz * fl + 0.6 * u) * h * h;
      }
      T.p[0].copy(v1);
      for (let it = 0; it < 5; it++) for (let k = 1; k < T.n; k++) {
        const a = T.p[k - 1], b = T.p[k], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1e-5, e = (d - T.seg) / d, wa = k === 1 ? 0 : 0.5, wb = 1 - wa;
        a.x += dx * e * wa; a.y += dy * e * wa; a.z += dz * e * wa; b.x -= dx * e * wb; b.y -= dy * e * wb; b.z -= dz * e * wb;
        const cx = b.x - body.x, cy = b.y - body.y, cz = b.z - body.z, c = Math.hypot(cx, cy * 0.7, cz); if (c < 0.2) { const m = 0.2 / (c || 1e-4); b.x = body.x + cx * m; b.z = body.z + cz * m; }
      }
    }
    const A = T.m.geometry.attributes.position; v2.set(1, 0, 0).applyQuaternion(q);
    for (let k = 0; k < T.n; k++) { const p = T.p[k], w = (0.05 + 0.045 * Math.sin((k / T.n) * 2.6)) * (k === T.n - 1 ? 0.5 : 1), tw = Math.sin(k * 0.5 + time * 5) * 0.3; A.setXYZ(k * 2, p.x - v2.x * w, p.y - v2.y * w + tw * w, p.z - v2.z * w); A.setXYZ(k * 2 + 1, p.x + v2.x * w, p.y + v2.y * w - tw * w, p.z + v2.z * w); }
    A.needsUpdate = true; T.m.geometry.computeVertexNormals();
  }

  update(dt, pl, time, act) {
    const v = pl.v, hs = Math.hypot(v.x, v.z), S = pl.state; let P, k = 13;
    const up = v1.set(0, 1, 0), fw = v2.set(Math.sin(pl.yaw), 0, Math.cos(pl.yaw)); let kr = 12; this.lift = 0;
    if (act) { P = act.pose; k = act.k || 26; if (act.up) up.copy(act.up); }
    else if (S === 'ground') {
      if (pl.hardLand > 0.02 && hs < 6) { P = POSE.crouch; k = 24; }
      else if (hs > 0.7) { const r = Math.min(1, hs / 15); this.ph += dt * (6.5 + hs * 0.72); P = POSE.run(this.ph, r); k = 26; }
      else P = pl.guard ? POSE.guard(time) : POSE.idle(time);
      if (pl.rollT > 0) { P = POSE.tuck; k = 28; }
    } else if (S === 'swing') {
      const u = Math.max(-1, Math.min(1, (pl.ang ?? 0) / 0.95)); P = POSE.swing(u, pl.hand, time); k = 9;
      up.copy(pl.anchor).sub(pl.p).normalize().lerp(Yv, 0.22).normalize(); if (hs > 2) fw.set(v.x, v.y * 0.4, v.z).normalize(); kr = 9;
    } else if (S === 'launch') { P = POSE.pull; k = 16; fw.copy(v).normalize(); if (Math.abs(fw.y) > 0.9) fw.y *= 0.9; kr = 18; }
    else if (S === 'perch') { P = POSE.perch(time); k = 18; }
    else if (S === 'wall') { this.ph += dt * (3 + pl.v.length() * 0.75); const sp = pl.v.length();
      if (sp > 8.5) { P = POSE.run(this.ph, 0.85); k = 24; up.copy(pl.n); fw.copy(pl.v).normalize(); this.lift = -0.42; } else { P = POSE.crawl(this.ph, Math.min(1, sp / 2.5)); up.set(0, 1, 0); fw.copy(pl.n).negate(); this.lift = 0.06; } kr = 16; }
    else { // air
      if (pl.trick > 0) { P = [POSE.tuck, POSE.star, POSE.sail, POSE.tuck][pl.trickKind]; k = 14; }
      else if (pl.dive || v.y < -36) { P = POSE.dive(time); k = 8; const d = v3.copy(v).normalize(); up.copy(d).negate().lerp(Yv, 0.05).normalize(); up.set(d.x, d.y, d.z); fw.set(-Math.sin(pl.yaw) * d.y, hs * 0 + Math.hypot(d.x, d.z), -Math.cos(pl.yaw) * d.y); fw.set(-fw.x, -fw.y, -fw.z); kr = 6; }
      else if (pl.zipT > 0) { P = POSE.zip; k = 20; }
      else if (pl.flip > 0) { P = POSE.tuck; k = 16; }
      else if (v.y > 5) { P = pl.lofted ? POSE.launch : POSE.jump; k = 11; }
      else { P = POSE.fall(time); k = 7; }
      if (hs > 8 && !pl.dive) up.set((v.x / hs) * 0.16, 1, (v.z / hs) * 0.16).normalize();
    }
    // bank into turns
    const side = v3.set(-fw.z, 0, fw.x); const turnR = this.lastYaw === undefined ? 0 : Math.atan2(Math.sin(pl.yaw - this.lastYaw), Math.cos(pl.yaw - this.lastYaw)) / Math.max(dt, 1e-3); this.lastYaw = pl.yaw;
    this.lean += (Math.max(-0.55, Math.min(0.55, -turnR * hs * 0.011)) - this.lean) * Math.min(1, dt * 7); if (S !== 'wall' && !act) up.addScaledVector(side, this.lean).normalize();
    // build the orientation: keep "up", make forward perpendicular
    const x = side.crossVectors(up, fw); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const z = fw.crossVectors(x, up); mt.makeBasis(x, up, z); q2.setFromRotationMatrix(mt); this.root.quaternion.slerp(q2, 1 - Math.exp(-dt * (act ? 22 : kr)));
    // spins
    let ang = 0; const ax = this.spinA; ax.set(1, 0, 0);
    if (pl.trick > 0) { this.spin += dt * [11, 7, 5, 13][pl.trickKind]; ang = this.spin; if (pl.trickKind === 1) ax.set(0, 1, 0); if (pl.trickKind === 2) ax.set(0.2, 0.25, 1).normalize(); if (pl.trickKind === 3) ax.set(-1, 0.25, 0).normalize(); }
    else if (pl.rollT > 0) { ang = (1 - pl.rollT / 0.42) * 6.283; this.spin = 0; }
    else if (pl.flip > 0) { ang = (1 - pl.flip / pl.flipD) * 6.283 * pl.flipS; this.spin = 0; }
    else if (act?.spin) { ang = act.spin; ax.set(...(act.axis || [0, 1, 0])); this.spin = 0; }
    else this.spin = 0;
    q1.setFromAxisAngle(ax, ang); this.pivot.quaternion.slerp(q1, ang ? 1 : 1 - Math.exp(-dt * 12));
    this.root.position.copy(pl.p); this.root.position.addScaledVector(up.set(0, 1, 0).applyQuaternion(this.root.quaternion), 0.03 + (S === 'ground' ? 0 : 0) + (pl.rollT > 0 ? -0.4 : 0)); if (S === 'wall') this.root.position.addScaledVector(pl.n, this.lift < 0 ? 0.55 : 0.12);
    this.pose(P, dt, k); this.root.updateMatrixWorld(true);
    if (S === 'swing') { this.aim(pl.hand > 0 ? 'uaL' : 'uaR', pl.hand > 0 ? 'faL' : 'faR', pl.real, Math.min(1, pl.t * 9)); this.root.updateMatrixWorld(true); }
  }
  cloth(dt, vel, time) { for (const t of this.tails) this.tail(t, dt, vel, time); }
  hand(h, out) { return this.b[h > 0 ? 'haL' : 'haR'].getWorldPosition(out); }
}

/* ---------- cable lines ---------- */
export class Lines {
  constructor(scene, n = 14) {
    this.l = []; const N = 26;
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, res: { value: 900 } },
      vertexShader: `attribute float s;uniform vec3 a,b;uniform float g,wob,life,uTime,res;varying float vs;varying float vt;varying float vw;
        void main(){float t=position.x*g;vec3 d=b-a;float L=length(d);vec3 n=normalize(d);vec3 p=a+d*t;vec3 side=normalize(cross(n,vec3(.13,.97,.2)));vec3 o2=cross(n,side);
        float w=sin(t*3.1416)*wob;p+=side*sin(t*22.-uTime*40.)*w+o2*cos(t*17.-uTime*33.)*w;p.y-=sin(t*3.1416)*(1.-life)*L*.09;
        vec4 v=viewMatrix*vec4(p,1.),v2=viewMatrix*vec4(p+n*.5,1.);vec2 dr=normalize(v2.xy/max(.1,-v2.z)-v.xy/max(.1,-v.z)+1e-6);float px=max(.013,-v.z*1.5/res);vw=.013/px;v.xy+=vec2(-dr.y,dr.x)*s*px;vs=s;vt=t*L;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `uniform float life;uniform float uNight;uniform vec3 uSunC;varying float vs;varying float vt;varying float vw;void main(){float br=.7+.3*sin(vt*42.+vs*3.);vec3 c=mix(vec3(.95,.83,.62),vec3(1.,.62,.22),smoothstep(.2,.9,abs(vs)))*br*(1.1+uNight*1.4);gl_FragColor=vec4(c,life*life*mix(.62,1.,vw)*smoothstep(1.05,.7,abs(vs)));}` });
    for (let i = 0; i < n; i++) {
      const g = new THREE.BufferGeometry(), p = [], s = [], I = []; for (let k = 0; k <= N; k++) { p.push(k / N, 0, 0, k / N, 0, 0); s.push(-1, 1); if (k < N) I.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('s', new THREE.Float32BufferAttribute(s, 1)); g.setIndex(I);
      const m = new THREE.Mesh(g, this.mat.clone()); Object.assign(m.material.uniforms, U, { res: this.mat.uniforms.res, a: { value: new THREE.Vector3() }, b: { value: new THREE.Vector3() }, g: { value: 0 }, wob: { value: 0 }, life: { value: 0 } });
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; scene.add(m); this.l.push({ m, u: m.material.uniforms, on: false, hold: false, t: 0 });
    }
  }
  fire(from, to, { hold = false, life = 0.35 } = {}) {
    const l = this.l.find(q => !q.on) || this.l[0]; l.on = true; l.hold = hold; l.t = 0; l.life = life; l.from = from; l.m.visible = true; l.u.b.value.copy(to); l.to = to.isVector3 ? null : to; return l;
  }
  drop(l) { if (l && l.hold) { l.hold = false; l.life = l.t + 0.45; l.free = l.u.a.value.clone(); } }
  update(dt) {
    for (const l of this.l) if (l.on) {
      l.t += dt; const u = l.u; if (l.free) u.a.value.lerp(TV.copy(l.free).lerp(u.b.value, 0.25), Math.min(1, dt * 5)); else l.from(u.a.value);
      u.g.value = Math.min(1, l.t / 0.085); u.wob.value = Math.max(0, 0.55 - l.t * 2.4) * 0.9 + (l.free ? 0.35 : 0);
      u.life.value = l.hold ? 1 : Math.max(0, Math.min(1, (l.life - l.t) / 0.3)); if (!l.hold && l.t > l.life) { l.on = false; l.free = null; l.m.visible = false; }
    }
  }
}
