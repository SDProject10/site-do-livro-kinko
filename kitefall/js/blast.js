// Fire, smoke, scorch marks and flying metal: everything an exploding car leaves in the air.
import * as THREE from '../vendor/three.module.min.js';
import { U, NOISE, std } from './gfx.js';
const R = (a, b) => a + Math.random() * (b - a), MAX = 220, BITS = 72;
// kinds: 0 fireball turning to smoke, 1 smoke, 2 flash, 3 ground shock ring, 4 scorch mark, 5 small flame
export class Blast {
  constructor(scene, floor) {
    this.p = []; this.bits = []; this.floor = floor; this.glow = 0;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); this.B = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', this.A); g.setAttribute('iB', this.B); g.instanceCount = 0;
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U,
      vertexShader: `attribute vec4 iA,iB;varying vec2 q;flat varying vec3 k;varying float vy;void main(){q=position.xy;k=iB.xyz;vec4 v;
        if(iB.z>2.5&&iB.z<4.5){vec3 w=iA.xyz+vec3(q.x,0.,q.y)*iA.w;v=viewMatrix*vec4(w,1.);v.xyz*=.996;}else{float a=iB.w;vec2 r=mat2(cos(a),-sin(a),sin(a),cos(a))*q;v=viewMatrix*vec4(iA.xyz,1.);v.xy+=(iB.z>4.5?q:r)*iA.w*(iB.z>4.5?vec2(.6,1.):vec2(1.));}if(iB.z<2.5)v.xyz*=iB.z>1.5?.18:max(.25,1.-iA.w*1.15/length(v.xyz));vy=q.y;gl_Position=projectionMatrix*v;}`,
      fragmentShader: `${NOISE}\nuniform float uNight;uniform vec3 uSunC,uZen;varying vec2 q;flat varying vec3 k;varying float vy;
        float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
        void main(){float t=k.x,s=k.y*37.,r=length(q),a;vec3 c;if(r>1.)discard;
          vec3 day=mix(vec3(.5),vec3(.06),uNight)*(.6+.4*uSunC);
          if(k.z>4.5){float n=fb(vec2(q.x*2.4+s,q.y*1.7-t*3.-s));float f=smoothstep(.0,.55,(1.-abs(q.x)*1.5-max(0.,q.y)*.9)*.9+n*.8-.62)*(1.-t);gl_FragColor=vec4(mix(vec3(2.2,.35,.04),vec3(5.,2.7,.8),f)*f,f*.25);return;}
          if(k.z>3.5){float n=fb(q*3.+s);a=smoothstep(1.,.25,r+n*.55-.2)*.86*(1.-smoothstep(.8,1.,t));gl_FragColor=vec4(vec3(.008,.007,.006)*a,a);return;}
          if(k.z>2.5){float w=exp(-pow((r-.86)*13.,2.))*(1.-t)*.55*(.5+vn(q*6.+s));gl_FragColor=vec4(day*vec3(.95,.86,.74)*w,w*.8);return;}
          if(k.z>1.5){float f=pow(1.-r,2.)*pow(1.-t,2.);gl_FragColor=vec4(vec3(4.2,2.5,1.1)*f,0.);return;}
          float n=fb(q*1.9+s+vec2(0.,-t*.7)),e=fb(q*4.3-s*1.3-t);float d=1.-r+(n-.5)*1.15;a=smoothstep(.08,.5,d);
          vec3 N=normalize(vec3(q*.9+(vec2(n,e)-.5)*1.5,.6));float l=.42+.58*clamp(N.y*.8+.25,0.,1.);vec3 sm=day*mix(vec3(.12,.11,.105),vec3(.34,.33,.32),k.z>.5?.35:smoothstep(.4,1.,t))*l*(.65+.7*n);
          float hot=k.z>.5?0.:clamp(1.25-t*2.3+(n-.5)*1.3+(d-.45)*.8,0.,1.);
          vec3 fire=mix(vec3(1.6,.16,.015),vec3(4.6,1.5,.22),smoothstep(.12,.6,hot));fire=mix(fire,vec3(5.6,3.7,1.6),smoothstep(.62,1.,hot));c=mix(sm,fire*(.55+.75*e),smoothstep(.02,.3,hot));
          a*=(1.-smoothstep(.45,1.,t))*(k.z>.5?.62*smoothstep(0.,.12,t):.96);gl_FragColor=vec4(c*a,a*mix(1.,.72,hot));}` });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 8; this.m.visible = false; scene.add(this.m);
    // torn panels
    const b = new THREE.BoxGeometry(0.62, 0.03, 0.42, 3, 1, 2), P = b.attributes.position; for (let i = 0; i < P.count; i++) P.setXYZ(i, P.getX(i) * (1 + 0.25 * Math.sin(P.getZ(i) * 9)), P.getY(i) + Math.sin(P.getX(i) * 6 + P.getZ(i) * 5) * 0.07, P.getZ(i)); b.computeVertexNormals();
    this.D = new THREE.InstancedMesh(b, std({ color: 0xffffff, roughness: 0.6, metalness: 0.45 }, {}), BITS); this.D.setColorAt(0, new THREE.Color(1, 1, 1)); this.D.count = 0; this.D.frustumCulled = false; this.D.castShadow = this.D.receiveShadow = true; scene.add(this.D); this.o = new THREE.Object3D();
  }
  puff(kind, x, y, z, vx, vy, vz, s0, s1, life, late = 0) { if (this.p.length >= MAX) { const i = this.p.findIndex(p => p.kind !== 4); this.p.splice(Math.max(0, i), 1); } this.p.push({ kind, x, y, z, vx, vy, vz, s0, s1, life, t: -late, seed: Math.random(), a: R(0, 6.28), w: R(-0.7, 0.7) }); }
  boom(at, ground, tint = 0x555555, k = 1) {
    this.puff(2, at.x, at.y + 0.5, at.z, 0, 0, 0, 5 * k, 9 * k, 0.22); this.puff(3, at.x, ground + 0.12, at.z, 0, 0, 0, 1, 10 * k, 0.55); this.puff(4, at.x, ground + 0.035, at.z, 0, 0, 0, 3.3 * k, 3.5 * k, 26);
    for (let i = 0; i < 15; i++) { const a = R(0, 6.28), s = R(1, 7) * k; this.puff(0, at.x + Math.cos(a) * 0.5, at.y + R(-0.2, 0.7), at.z + Math.sin(a) * 0.5, Math.cos(a) * s, R(1.5, 9) * k, Math.sin(a) * s, R(0.5, 1) * k, R(1.9, 3.3) * k, R(0.7, 1.5), i > 9 ? R(0, 0.12) : 0); }
    for (let i = 0; i < 9; i++) this.puff(1, at.x + R(-0.8, 0.8), at.y + R(0, 1), at.z + R(-0.8, 0.8), R(-0.8, 0.8), R(1.6, 4), R(-0.8, 0.8), 1 * k, R(2.6, 4.2) * k, R(2.2, 4), R(0.15, 0.7));
    for (let i = 0; i < 13; i++) { if (this.bits.length >= BITS) this.bits.shift(); const a = R(0, 6.28), s = R(3, 13); this.bits.push({ x: at.x, y: at.y + 0.4, z: at.z, vx: Math.cos(a) * s, vy: R(5, 14), vz: Math.sin(a) * s, rx: R(0, 6), ry: R(0, 6), wx: R(-14, 14), wy: R(-9, 9), s: R(0.35, 1.15), t: 0, hot: i % 3 === 0, c: new THREE.Color(i % 3 ? tint : 0x151413).multiplyScalar(R(0.35, 0.9)) }); }
    U.uBoom.value.set(at.x, at.y + 1.2, at.z, 1); this.glow = 1;
  }
  fume(at, fire) { this.puff(1, at.x + R(-0.25, 0.25), at.y, at.z + R(-0.25, 0.25), R(-0.3, 0.3), R(1.5, 2.6), R(-0.3, 0.3), 0.22, R(1, 1.7), R(1.1, 1.9)); if (fire) this.puff(5, at.x + R(-0.45, 0.45), at.y + 0.25, at.z + R(-0.45, 0.45), 0, 0.9, 0, 0.35, R(0.6, 0.95), R(0.35, 0.6)); }
  clear() { this.p.length = this.bits.length = 0; this.glow = 0; U.uBoom.value.w = 0; }
  update(dt, cam) {
    this.glow *= Math.exp(-dt * 4.2); U.uBoom.value.w = this.glow > 0.01 ? this.glow * 0.75 : 0;
    this.p = this.p.filter(p => (p.t += dt) < p.life); const c = cam.position;
    for (const p of this.p) { if (p.t < 0) continue; const k = Math.exp(-dt * (p.kind === 0 ? 3.4 : 1.1)); p.vx *= k; p.vz *= k; p.vy = p.kind < 2 ? (p.vy - 1.1) * k + 1.1 : p.vy; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt; p.d = p.kind === 4 ? 1e9 : (p.x - c.x) ** 2 + (p.y - c.y) ** 2 + (p.z - c.z) ** 2; }
    const L = this.p.filter(p => p.t >= 0).sort((a, b) => b.d - a.d); L.forEach((p, i) => { const t = p.t / p.life, e = 1 - (1 - t) ** (p.kind === 1 ? 1.6 : 3); this.A.setXYZW(i, p.x, p.y, p.z, p.s0 + (p.s1 - p.s0) * e); this.B.setXYZW(i, t, p.seed, p.kind, p.a); });
    this.m.visible = L.length > 0; this.m.geometry.instanceCount = L.length; if (L.length) for (const a of [this.A, this.B]) { a.clearUpdateRanges(); a.addUpdateRange(0, L.length * 4); a.needsUpdate = true; }
    this.bits = this.bits.filter(b => (b.t += dt) < 9); const o = this.o;
    this.bits.forEach((b, i) => {
      if (!b.rest) { b.vy -= 20 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rx += b.wx * dt; b.ry += b.wy * dt; const f = this.floor(b.x, b.z, b.y + 0.5) + 0.05; if (b.y < f) { b.y = f; b.vy *= -0.3; b.vx *= 0.5; b.vz *= 0.5; b.wx *= 0.4; b.wy *= 0.4; if (Math.abs(b.vy) < 1.2) { b.rest = true; b.rx = Math.round(b.rx / Math.PI) * Math.PI; } } if (b.hot && b.t < 0.9 && Math.random() < dt * 26) this.puff(1, b.x, b.y, b.z, 0, 0.5, 0, 0.12, 0.6, 0.8); }
      o.position.set(b.x, b.y, b.z); o.rotation.set(b.rx, b.ry, 0); o.scale.setScalar(b.s * Math.min(1, (9 - b.t) * 2)); o.updateMatrix(); this.D.setMatrixAt(i, o.matrix); this.D.setColorAt(i, b.c);
    });
    this.D.count = this.bits.length; if (this.bits.length) { this.D.instanceMatrix.needsUpdate = true; this.D.instanceColor.needsUpdate = true; }
  }
}
