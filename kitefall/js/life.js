// Draws what the worker threads simulate: citizens, traffic, birds. Plus particles.
import * as THREE from '../vendor/three.module.min.js';
import { G, EXT, roadX, roadZ } from './citydata.js';
import { std, merge, box, cyl, U } from './gfx.js';
import { walkers, LOD } from './rig.js';
const C = new THREE.Color();
const GL = 'attribute float glow;varying float vG;\n';

export class Life {
  constructor(scene, city) { this.scene = scene; this.city = city; this.w = []; this.ms = {}; this.cores = 0; }
  stop() { this.w.forEach(w => { w.k.terminate(); w.near?.forEach(m => { m.removeFromParent(); m.dispose(); }); w.mesh.removeFromParent(); w.mesh.geometry.dispose(); }); this.w = []; }
  start(q) {
    this.stop(); this.q = q;
    const cores = Math.max(1, (navigator.hardwareConcurrency || 4) - 1), nP = q.allCores ? Math.max(2, cores - 2) : Math.min(3, Math.max(1, cores - 2));
    const blocks = this.city.blocks.map(b => [b.x0, b.x1, b.z0, b.z1]);
    const lanes = [];
    for (let i = 0; i <= G.cols; i++) for (const [o, dir] of [[2.2, -1], [6, -1], [-2.2, 1], [-6, 1]]) lanes.push({ axis: 1, at: roadX(i) + o, from: -EXT.z, len: EXT.z * 2, dir });
    for (let j = 0; j <= G.rows; j++) for (const [o, dir] of [[2.4, 1], [-2.4, -1]]) lanes.push({ axis: 0, at: roadZ(j) + o, from: -EXT.x, len: EXT.x * 2, dir });
    for (const l of lanes) { l.stops = []; const n = l.axis ? G.rows : G.cols, p = l.axis ? G.pz : G.px, m = (l.axis ? G.sz : G.ax) + 5.2; for (let k = 0; k <= n; k++) { const s = k * p - m; if (s > 4) l.stops.push(s); } }
    for (let i = 0; i < nP; i++) this.spawn('peds', this.pedMesh(Math.ceil(q.near / nP)), { blocks }, Math.floor(q.peds / nP), i);
    this.spawn('cars', this.carMesh(1800), { lanes }, q.cars, 0);
    this.spawn('birds', this.birdMesh(q.birds), { flocks: 5 }, q.birds, 0);
    this.cores = this.w.length + 1; this.count = q.peds;
  }
  spawn(kind, mesh, data, n, id) {
    this.scene.add(mesh); let k;
    try { k = new Worker(new URL('./crowd.worker.js', import.meta.url)); } catch { return; }
    const w = { kind, mesh, k, busy: false, dt: 0, cur: null }; k.onmessage = e => { w.busy = false; this.ms[kind + id] = e.data.ms; w.cur = e.data.out; w.age = 0; this.write(w); };
    k.onerror = () => { w.busy = true; }; k.postMessage({ init: kind, data, n, id }); this.w.push(w); if (kind === 'peds') { w.near = [0, 1, 2].map(i => { const m = walkers('cit' + i, this.q.hero); this.scene.add(m); return m; }); }
  }
  pedMesh(n) {
    // part ids: 0 torso, 1/2 legs, 3/4 arms, 5 head, 6 hair
    const g = merge([
      { g: new THREE.CapsuleGeometry(0.17, 0.36, 3, 8).scale(1.1, 1, 0.72).translate(0, 1.17, 0), e: 0 },
      { g: cyl(0.085, 0.06, 0.84, 0.09, 0.45, 0, 7), e: 1 }, { g: cyl(0.085, 0.06, 0.84, -0.09, 0.45, 0, 7), e: 2 }, { g: box(0.1, 0.08, 0.25, 0.09, 0.04, 0.05), e: 1 }, { g: box(0.1, 0.08, 0.25, -0.09, 0.04, 0.05), e: 2 },
      { g: cyl(0.055, 0.042, 0.6, 0.25, 1.12, 0, 6), e: 3 }, { g: cyl(0.055, 0.042, 0.6, -0.25, 1.12, 0, 6), e: 4 },
      { g: new THREE.IcosahedronGeometry(0.115, 1).scale(0.9, 1.12, 1).translate(0, 1.62, 0.01), e: 5 }, { g: new THREE.IcosahedronGeometry(0.125, 1).scale(0.95, 0.95, 1).translate(0, 1.67, -0.025), e: 6 }]);
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.InstancedMesh(g, std({ color: 0xffffff, roughness: 0.85 }, {
      vsHead: GL + 'attribute vec2 iP;flat varying float vI;\n',
      vs: `vG=glow;vI=iP.y;{float s=sin(iP.x);float a=0.;vec2 pv=vec2(0);if(glow>.5&&glow<2.5){a=(glow<1.5?s:-s)*.52;pv=vec2(.9,0.);}else if(glow>2.5&&glow<4.5){a=(glow<3.5?-s:s)*.5;pv=vec2(1.4,0.);}
        float cs=cos(a),sn=sin(a);vec2 q=vec2(transformed.y-pv.x,transformed.z);transformed.y=pv.x+q.x*cs-q.y*sn;transformed.z=q.x*sn+q.y*cs;transformed.y+=abs(cos(iP.x))*.035;float sc=.9+.16*fract(iP.y*.37);transformed*=vec3(sc);}`,
      fsHead: 'varying float vG;flat varying float vI;', color: `{float a=h11(vI),b=h11(vI+7.),d=h11(vI+13.);vec3 sh=.5+.5*cos(6.283*(a+vec3(0,.3,.6)));sh=mix(sh,vec3(dot(sh,vec3(.33))),.55)*mix(.25,.95,b);vec3 pa=mix(vec3(.08,.1,.15),vec3(.34,.28,.2),d*d);vec3 sk=mix(vec3(.72,.5,.38),vec3(.2,.11,.07),h11(vI+21.));vec3 hr=mix(vec3(.05,.035,.03),vec3(.42,.27,.13),pow(h11(vI+31.),2.));
        diffuseColor.rgb=vG<.5?sh:vG<2.5?pa:vG<4.5?sh*.92:vG<5.5?sk:hr;}` }), n);
    m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; return m;
  }
  carMesh(n) {
    const prof = pts => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); return s; };
    const ex = (pts, w, b = 0.06) => new THREE.ExtrudeGeometry(prof(pts), { depth: w - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2 }).translate(0, 0, -w / 2 + b).rotateY(-Math.PI / 2);
    const parts = [
      { g: ex([[-2.2, 0.42], [2.2, 0.42], [2.27, 0.66], [2.05, 0.86], [1.05, 0.98], [-1.75, 1.0], [-2.25, 0.88]], 1.84), e: 0 },
      { g: ex([[-1.62, 0.98], [0.98, 0.96], [0.32, 1.44], [-1.05, 1.47]], 1.56), e: 2 }, { g: ex([[-1.12, 1.44], [0.3, 1.42], [0.2, 1.49], [-1.0, 1.52]], 1.5, 0.03), e: 0 },
      { g: box(1.9, 0.14, 4.2, 0, 0.36, 0), e: 3 }];
    for (const x of [-0.82, 0.82]) for (const z of [-1.38, 1.4]) { parts.push({ g: cyl(0.34, 0.34, 0.24, 0, 0, 0, 14).rotateZ(Math.PI / 2).translate(x, 0.34, z), e: 3 }); parts.push({ g: cyl(0.2, 0.2, 0.26, 0, 0, 0, 10).rotateZ(Math.PI / 2).translate(x, 0.34, z), e: 4 }); }
    for (const x of [-0.66, 0.66]) { parts.push({ g: box(0.4, 0.14, 0.08, x, 0.72, 2.24), e: 5 }); parts.push({ g: box(0.42, 0.12, 0.08, x, 0.78, -2.26), e: 6 }); } parts.push({ g: box(0.5, 0.16, 0.2, 0, 1.6, -0.3), e: 7 });
    const g = merge(parts); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.InstancedMesh(g, std({ color: 0xffffff, roughness: 0.3, metalness: 0.2 }, {
      vsHead: GL + 'attribute vec2 iP;flat varying float vI;\n', vs: 'vG=glow;vI=iP.y;if(glow>6.5&&fract(iP.y*.31)>.3)transformed*=0.;', fsHead: 'varying float vG;flat varying float vI;vec3 cE;float cR;',
      color: `{float a=h11(vI);bool taxi=fract(vI*.31)<=.3;vec3 p=a<.2?vec3(.55,.56,.55):a<.38?vec3(.06,.065,.07):a<.55?vec3(.75,.73,.68):a<.7?vec3(.32,.06,.045):a<.85?vec3(.06,.13,.22):vec3(.12,.2,.16);if(taxi)p=vec3(.12,.42,.4);cE=vec3(0);cR=.28;
        vec3 c=p;if(vG>1.5&&vG<2.5){c=vec3(.02,.025,.03);cR=.05;}else if(vG<3.5&&vG>2.5){c=vec3(.03);cR=.9;}else if(vG>3.5&&vG<4.5){c=vec3(.5);}else if(vG>4.5&&vG<5.5){c=vec3(.9);cE=vec3(1.,.9,.7)*(.4+9.*uNight);}else if(vG>5.5&&vG<6.5){c=vec3(.4,.02,.01);cE=vec3(1.,.06,.02)*(.25+4.*uNight);}else if(vG>6.5){c=vec3(.95,.9,.7);cE=vec3(1.,.8,.45)*(.3+2.*uNight);}
        diffuseColor.rgb=c;}`, rough: 'roughnessFactor=cR;', emissive: 'totalEmissiveRadiance+=cE;' }), n);
    m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; return m;
  }
  birdMesh(n) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.28, 0.06, 0, -0.1, -0.06, 0, -0.1, 0.03, 0, 0.12, 0.62, 0, -0.08, 0.03, 0, -0.08, -0.03, 0, 0.12, -0.03, 0, -0.08, -0.62, 0, -0.08, 0, 0, -0.08, 0.09, 0, -0.3, -0.09, 0, -0.3], 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(12).fill([0, 1, 0]).flat(), 3)); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.InstancedMesh(g, std({ color: 0xd8d4cc, side: THREE.DoubleSide }, { vsHead: 'attribute vec2 iP;\n', vs: 'transformed.y+=abs(position.x)*sin(uTime*11.+iP.y*3.)*.75;' }), n); m.count = 0; m.frustumCulled = false; return m;
  }
  write(w) {
    const o = w.cur, m = w.mesh, M = m.instanceMatrix.array, P = m.geometry.attributes.iP.array, n = Math.min(o.length / 6, m.instanceMatrix.count);
    if (w.near) { // people close to the camera get a sculpted body, everyone else the light one
      const c = LOD.cam.position, R = this.q.heroR ** 2, cnt = [0, 0, 0], cap = this.q.hero; let j = 0;
      for (let i = 0; i < n; i++) {
        const a = i * 6, x = o[a] - c.x, z = o[a + 1] - c.z, v = o[a + 5] % 3; let t = m, q = 0; if (x * x + z * z + c.y * c.y < R && cnt[v] < cap) { t = w.near[v]; q = cnt[v]++; } else q = j++;
        const T = t.instanceMatrix.array, Q = t.geometry.attributes.iP.array, k = q * 16, dx = o[a + 2], dz = o[a + 3]; T[k] = dz; T[k + 1] = 0; T[k + 2] = -dx; T[k + 4] = T[k + 6] = 0; T[k + 5] = 1; T[k + 8] = dx; T[k + 9] = 0; T[k + 10] = dz; T[k + 12] = o[a]; T[k + 13] = G.curb; T[k + 14] = o[a + 1]; T[k + 15] = 1; Q[q * 2] = o[a + 4]; Q[q * 2 + 1] = o[a + 5];
      }
      m.count = j; w.near.forEach((t, v) => { t.count = cnt[v]; t.visible = cnt[v] > 0; t.instanceMatrix.needsUpdate = true; t.geometry.attributes.iP.needsUpdate = true; }); m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iP.needsUpdate = true; return;
    }
    for (let i = 0; i < n; i++) {
      const a = i * 6, k = i * 16;
      if (w.kind === 'birds') { const vx = o[a + 3], vy = o[a + 4], vz = o[a + 5], s = Math.hypot(vx, vy, vz) || 1, hx = Math.hypot(vx, vz) || 1, fx = vx / s, fy = vy / s, fz = vz / s, rx = vz / hx, rz = -vx / hx; M[k] = rx; M[k + 1] = 0; M[k + 2] = rz; M[k + 4] = fy * rz - 0; M[k + 5] = fz * rx - fx * rz; M[k + 6] = -fy * rx; M[k + 8] = fx; M[k + 9] = fy; M[k + 10] = fz; M[k + 12] = o[a]; M[k + 13] = o[a + 1]; M[k + 14] = o[a + 2]; M[k + 15] = 1; P[i * 2 + 1] = i % 97; }
      else {
        const dx = o[a + 2], dz = o[a + 3], car = w.kind === 'cars', bus = car && o[a + 4] > 1.0, e = car ? Math.min(1, bus ? o[a + 4] / 2 : o[a + 4]) : 1, sx = e * (bus ? 1.15 : 1), sy = e * (bus ? 1.7 : 1), sz = e * (bus ? 1.6 : 1);
        M[k] = dz * sx; M[k + 1] = 0; M[k + 2] = -dx * sx; M[k + 5] = sy; M[k + 8] = dx * sz; M[k + 9] = 0; M[k + 10] = dz * sz; M[k + 12] = o[a]; M[k + 13] = car ? 0 : G.curb; M[k + 14] = o[a + 1]; M[k + 15] = 1; P[i * 2] = car ? 0 : o[a + 4]; P[i * 2 + 1] = o[a + 5];
      }
    }
    m.count = n; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iP.needsUpdate = true;
  }
  update(dt, t, p) {
    for (const w of this.w) {
      w.dt += dt;
      if (w.cur && w.age > 0) this.glide(w, dt);
      w.age = (w.age || 0) + dt;
      if (!w.busy) { w.busy = true; w.k.postMessage({ dt: w.dt, t, x: p.x, y: p.y, z: p.z, r: this.q.range }); w.dt = 0; }
    }
  }
  glide(w, dt) { // keep birds moving smoothly between worker answers
    if (w.kind !== 'birds') return; const M = w.mesh.instanceMatrix.array, o = w.cur; for (let i = 0; i < w.mesh.count; i++) { M[i * 16 + 12] += o[i * 6 + 3] * dt; M[i * 16 + 13] += o[i * 6 + 4] * dt; M[i * 16 + 14] += o[i * 6 + 5] * dt; } w.mesh.instanceMatrix.needsUpdate = true;
  }
}

/* ---------- particles ---------- */
export class FX {
  constructor(scene, n = 2600) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 4); this.s = new Float32Array(n * 2); this.l = new Float32Array(n * 4);
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3)); g.setAttribute('col', new THREE.BufferAttribute(this.c, 4)); g.setAttribute('sz', new THREE.BufferAttribute(this.s, 2)); this.u = { h: { value: 800 } };
    const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 col;attribute vec2 sz;uniform float h;varying vec4 c;varying float a;void main(){c=col;a=sz.y;vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=col.a>0.?clamp(sz.x*h/-m.z,1.,260.):0.;if(col.a<=0.)gl_Position=vec4(2.);}',
      fragmentShader: 'varying vec4 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;float k=smoothstep(1.,.0,d)*c.a;gl_FragColor=vec4(c.rgb*k,k*a);}' }));
    m.frustumCulled = false; m.renderOrder = 7; scene.add(m);
    this.rings = Array.from({ length: 6 }, () => { const r = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { k: { value: 0 }, c: { value: new THREE.Color() } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 v;uniform float k;uniform vec3 c;void main(){float d=length(v);gl_FragColor=vec4(c*smoothstep(1.,.97,d)*smoothstep(.72,1.,d)*k*2.5,1.);}' })); r.visible = false; r.renderOrder = 6; scene.add(r); return { m: r, t: 0 }; });
  }
  add(x, y, z, vx, vy, vz, { c = 0xffffff, life = 0.6, size = 0.1, grav = 0, solid = 0, drag = 0.6, k = 1 } = {}) {
    const i = this.i = (this.i + 1) % this.n; this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3); C.set(c); this.c.set([C.r * k, C.g * k, C.b * k, 1], i * 4); this.s.set([size, solid], i * 2); this.l.set([life, life, grav, drag], i * 4);
  }
  burst(p, n, sp, o = {}, dir = null) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u), s = sp * (0.3 + Math.random()); this.add(p.x, p.y, p.z, Math.cos(a) * r * s + (dir ? dir.x : 0), u * s + (dir ? dir.y : 0), Math.sin(a) * r * s + (dir ? dir.z : 0), { ...o, size: (o.size || 0.1) * (0.5 + Math.random()), life: (o.life || 0.5) * (0.6 + Math.random() * 0.7) }); } }
  dust(p, n, s = 3) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283; this.add(p.x, p.y + 0.1, p.z, Math.cos(a) * s * Math.random(), 0.4 + Math.random(), Math.sin(a) * s * Math.random(), { c: 0xb8a792, life: 0.9, size: 1.1, solid: 1, drag: 2.5, k: 0.35 }); } }
  ring(p, r, c = 0xffc070, life = 0.5) { const q = this.rings.find(a => a.t <= 0) || this.rings[0]; q.t = q.life = life; q.r = r; q.m.visible = true; q.m.position.set(p.x, p.y + 0.08, p.z); q.m.material.uniforms.c.value.set(c); }
  update(dt) {
    const { p, v, c, l, n } = this; for (let i = 0; i < n; i++) { const L = i * 4; if (l[L] <= 0) continue; l[L] -= dt; const I = i * 3, d = Math.exp(-dt * l[L + 3]); v[I] *= d; v[I + 1] = v[I + 1] * d - l[L + 2] * dt; v[I + 2] *= d; p[I] += v[I] * dt; p[I + 1] += v[I + 1] * dt; p[I + 2] += v[I + 2] * dt; c[L + 3] = Math.max(0, l[L] / l[L + 1]) * (this.s[i * 2 + 1] ? 0.32 : 1); }
    for (const k of ['position', 'col', 'sz']) this.g.attributes[k].needsUpdate = true;
    for (const r of this.rings) if (r.t > 0) { r.t -= dt; const u = 1 - r.t / r.life; r.m.scale.setScalar(Math.max(0.01, r.r * (1 - (1 - u) ** 2))); r.m.material.uniforms.k.value = 1 - u; if (r.t <= 0) r.m.visible = false; }
  }
}
