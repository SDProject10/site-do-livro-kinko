// The modelled skin of the city: window frames, shopfronts, cornices, fire escapes and street furniture from Blender.
import * as THREE from '../vendor/three.module.min.js';
import { std, patch, U } from './gfx.js';
import { PARTS } from './models.js';
export const KINDS = ['sash', 'arch', 'sashac', 'sashpl', 'deco', 'curtain', 'frame', 'awning', 'signed', 'cornice', 'crown', 'escape', 'tank', 'hvac', 'duct', 'dish', 'lamp', 'signal', 'bench', 'hydrant'];
// how far each piece is drawn, as a share of the quality setting's reach
const REACH = KINDS.map(k => ({ cornice: 1.6, crown: 1.7, escape: 1.35, awning: 1.25, signed: 1.25 })[k] || 1);
// vAo is clamped: on slivers thinner than a pixel the hardware reads it past its end, and the square of that is a white spark
const COLOR = /* glsl */`{float I=vI,s=vC.w;vec3 w=mix(vC.rgb,rWall(vC.rgb),retro(wPos)),c=vec3(.5);dR=.8;dM=0.;dE=vec3(0);
  float n=fbm(wPos.xy*1.7+wPos.zy*1.3);
  if(I<.5){c=w*.95;}else if(I<1.5){c=mix(w*1.15,vec3(.68,.62,.53),.72);dR=.86;}
  else if(I<2.5){float q=fract(s*7.3);c=q<.3?vec3(.035,.06,.05):q<.55?vec3(.42,.39,.32):q<.8?vec3(.05,.045,.045):vec3(.16,.07,.045);dR=.5;}
  else if(I<3.5){c=vec3(.03,.04,.045);dR=.08;}else if(I<4.5){c=vec3(.5,.52,.53);dR=.38;dM=.75;}
  else if(I<5.5){c=.5+.5*cos(6.283*(fract(s*5.1)+vec3(0,.33,.62)));c=mix(vec3(dot(c,vec3(.33))),c,.72)*.55;dE=c*uNight*.22;}
  else if(I<6.5){c=vec3(.76,.72,.62);dE=c*uNight*.16;}else if(I<7.5){c=mix(vec3(.2,.115,.06),vec3(.34,.21,.11),n);dR=.82;}
  else if(I<8.5){c=vec3(1.,.8,.5);dE=vec3(1.,.66,.33)*(.12+uNight*9.);}
  else if(I<9.5){c=.5+.5*cos(6.283*(fract(s*3.7)+vec3(.1,.4,.68)));c=mix(vec3(dot(c,vec3(.33))),c,.6)*.28;dR=.45;dE=c*uNight*.9;}
  else if(I<10.5){c=vec3(.07,.15,.03)*(.6+n);}else if(I<11.5){c=vec3(.035,.034,.036);dR=.55;dM=.4;}
  else if(I<12.5){c=vec3(.02);dR=.9;}else if(I<13.5){c=vec3(.42,.42,.4);dR=.85;}
  else if(I<16.5){float k=I<14.5?0.:I<15.5?2.:1.;c=k<.5?vec3(.55,.04,.025):k<1.5?vec3(.62,.4,.04):vec3(.03,.3,.14);dR=.45;
    #ifdef SIGNAL
    if(vO.z>.05&&vO.y>2.4){float ph=mod(uTime,26.),x=step(.5,s);float a=mod(ph-13.*(1.-x)+26.,26.);float on=k<.5?step(12.5,a):k<1.5?step(11.,a)*step(a,12.5):step(a,11.);if(vRd<.5)dE=c*on*14.;}
    #endif
  }else if(I>18.5){c=vec3(.36,.235,.085);dR=.5;dM=.55;}
  {float fd=smoothstep(12.,60.,distance(wPos,wCam));dR=mix(dR,.9,fd);dM*=1.-fd*.8;}
  c*=(.74+.42*n);
  float ao=clamp(vAo,0.,1.);c*=mix(.38,1.,ao*ao)*mix(.72,1.,smoothstep(0.,22.,wPos.y));dE+=vec3(1.,.62,.3)*uNight*.4*exp(-wPos.y*.16)*c;diffuseColor.rgb=c;}`;
const HEAD = 'attribute vec4 aI;attribute vec4 iC;flat varying float vI;varying float vAo;flat varying vec4 vC;varying vec3 vO;uniform vec3 uEye;uniform float uNR;\n';
// pieces sink back into the wall at the edge of their range, so nothing pops
const SINK = 'float far=floor(iC.w);transformed.z*=clamp((far-distance(instanceMatrix[3].xyz,uEye))/(far*.16),0.,1.);';
const COLLAPSE = 'if(distance(instanceMatrix[3].xyz,uEye)<uNR)transformed*=0.;';
const make = (vs, def) => { const m = std({ color: 0xffffff }, { vsHead: HEAD, vs: 'vI=aI.x;vAo=aI.y/255.;vC=vec4(iC.rgb,fract(iC.w));vO=position;' + vs, fsHead: 'flat varying float vI;varying float vAo;flat varying vec4 vC;varying vec3 vO;float dR,dM;vec3 dE;const float vRd=0.;\n', color: COLOR, rough: 'roughnessFactor=dR;', metal: 'metalnessFactor=dM;', emissive: 'totalEmissiveRadiance+=dE;' }); if (def) m.defines = { ...m.defines, [def]: 1 }; m.side = THREE.DoubleSide; return m; };
let mats; const M = () => mats || (mats = { wall: make(SINK), sig: make(SINK, 'SIGNAL'), stat: make(COLLAPSE), statSig: make(COLLAPSE, 'SIGNAL'), plain: make(''), depth: patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), { vsHead: 'attribute vec4 iC;uniform vec3 uEye;\n', vs: SINK }) });
const geo = g => { const q = new THREE.BufferGeometry(); q.index = g.index; for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); return q; };

// Loose props: a light version stands everywhere, and steps aside for the full model near the camera.
export function statics(kind, list, level = 'far') { // list: [x, y, z, ry, scale, seed]
  const g = geo(PARTS[kind][level]), C = new Float32Array(list.length * 4); list.forEach((p, i) => C.set([1, 1, 1, p[5] ?? 0.5], i * 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4));
  const m = new THREE.InstancedMesh(g, level === 'near' ? M().plain : kind === 'signal' ? M().statSig : M().stat, list.length), q = new THREE.Matrix4(), r = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3();
  list.forEach((p, i) => m.setMatrixAt(i, q.compose(v.set(p[0], p[1], p[2]), r.setFromAxisAngle(Y, p[3]), s.setScalar(p[4])))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}
export class Dress {
  constructor(scene, city) {
    this.scene = scene; this.city = city; this.sets = [new Map(), new Map()]; this.on = 0; this.out = null; this.at = 0; this.last = new THREE.Vector3(1e9, 0, 0); this.ms = 0; this.n = 0;
    try { this.k = new Worker(new URL('./dress.worker.js', import.meta.url)); } catch { return; }
    const c = new THREE.Color(), roofs = new Map(); for (const r of city.roofs) if (!r.bare) roofs.set(r.b, r.last ? 2 : 1);
    this.k.postMessage({ kinds: KINDS, props: city.props.map(p => [KINDS.indexOf(p[0]), ...p.slice(1)]), boxes: city.boxes.map(b => { c.set(b.col); return { x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, z0: b.z0, z1: b.z1, style: b.style, fh: b.fh, ww: b.ww, seed: b.seed % 97, roof: roofs.get(b) || 0, rgb: [c.r, c.g, c.b] }; }) });
    this.k.onmessage = e => { this.ms = e.data.ms; this.out = e.data.out; this.at = 0; }; this.k.onerror = () => { this.busy = true; };
  }
  // Two sets of meshes: one is on screen while the other is loaded over a few frames, then they trade places in one go.
  load(o) {
    const S = this.sets[1 - this.on], i = o.id >> 4, far = i >= KINDS.length, kind = KINDS[i % KINDS.length]; let m = S.get(o.id);
    if (!m || m.instanceMatrix.count < o.n) {
      const cap = Math.ceil(o.n * 1.4) + 24; if (m) { m.removeFromParent(); m.geometry.index = null; m.geometry.attributes = { iC: m.geometry.attributes.iC }; m.geometry.dispose(); m.dispose(); } // the shape itself is shared, so it stays
      const g = geo(PARTS[kind][far ? 'far' : 'near']); g.setAttribute('iC', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage));
      m = new THREE.InstancedMesh(g, kind === 'signal' ? M().sig : M().wall, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = M().depth; m.castShadow = !far || kind === 'escape' || kind === 'awning' || kind === 'cornice'; m.receiveShadow = true; m.boundingSphere = new THREE.Sphere(); m.matrixAutoUpdate = false; S.set(o.id, m); this.scene.add(m);
    }
    m.count = 0; m.visible = true; m.frustumCulled = false; m.userData.n = o.n; m.boundingSphere.center.set(o.s[0], o.s[1], o.s[2]); m.boundingSphere.radius = o.s[3]; // drawn empty for now: that is enough to send its data
    for (const [a, d] of [[m.instanceMatrix, o.M], [m.geometry.attributes.iC, o.C]]) { a.array.set(d); a.clearUpdateRanges(); a.addUpdateRange(0, d.length); a.needsUpdate = true; }
  }
  swap() {
    for (const m of this.sets[this.on].values()) m.visible = false; this.on = 1 - this.on; this.n = 0;
    const live = new Set(this.out.map(o => o.id)); for (const [id, m] of this.sets[this.on]) { m.visible = live.has(id); m.frustumCulled = true; m.count = m.visible ? m.userData.n : 0; this.n += m.count; } this.out = null;
  }
  update(cam, q, force) {
    if (!this.k || !q.dress) return; U.uNR.value = q.dress[0] * 1.6 - 4; const p = cam.position; if (this.out) { if (this.at >= this.out.length) { this.swap(); this.busy = false; } else for (let n = 0; this.at < this.out.length && (this.n === 0 || n < 9000);) { const o = this.out[this.at++]; n += o.n; this.load(o); } } if (this.busy || (!force && this.last.distanceToSquared(p) < 6 && this.q === q)) return;
    this.busy = true; this.q = q; this.last.copy(p); this.k.postMessage({ x: p.x, y: p.y, z: p.z, rn: q.dress[0], rf: q.dress[1], reach: REACH });
  }
}
