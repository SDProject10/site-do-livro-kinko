// Draws what the worker threads simulate: people and traffic. Plus particles.
import * as THREE from '../vendor/three.module.min.js';
import { G, EXT, roadX, roadZ } from './citydata.js';
import { std, patch, merge, box, cyl, U } from './gfx.js';
import { walkers, LOD } from './rig.js';
import { CARS, AXLES } from './models.js';
import { RU, MAXCARS, CARPAINT } from './rt.js';
const TYPES = ['sedan', 'suv', 'coupe', 'van', 'truck', 'bus'];
const C = new THREE.Color();
const GL = 'attribute float glow;varying float vG;\n';

// damage: how badly each end and side is crushed (0 to 7 each), packed into one number, plus 4096 once burnt out
const DENT = `vec3 crm(vec3 p){return sin(p*vec3(5.1,6.7,4.3)+sin(p.zxy*vec3(3.7,4.9,6.1)+vec3(1.,4.,2.))*1.7);}
vec4 dents(float D){return vec4(mod(D,8.),mod(floor(D/8.),8.),mod(floor(D/64.),8.),mod(floor(D/512.),8.))/7.;}
vec4 hurtAt(vec3 p,float D,float ty){float L=ty>4.5?5.9:ty>3.5?3.4:2.35;vec4 d=dents(D);float m=exp(-p.z*p.z/(L*L*.3));return d*vec4(smoothstep(.3,1.,p.z/L),smoothstep(.3,1.,-p.z/L),smoothstep(.1,.85,p.x)*m,smoothstep(.1,.85,-p.x)*m);}
`, CRUSH = 'if(iP.w>.5&&aW<.5){vec4 h=hurtAt(position,iP.w,iP.x);float s=h.x+h.y+h.z+h.w,bu=step(4096.,iP.w);vec3 w=crm(position*1.25+fract(iP.y*.618)*9.),w2=crm(position*3.1+4.);transformed.z-=(h.x-h.y)*(.5+.16*w.x);transformed.x-=(h.z-h.w)*(.26+.08*w.z);transformed.y+=(h.x+h.y)*.16*step(.45,position.y)*(.7+w.y);transformed.y-=bu*.2*smoothstep(1.,1.5,position.y)*(1.+.5*w.x);transformed+=(w*.085+w2*.03)*min(1.6,s+bu*.45);}';
export class Life {
  constructor(scene, city) { this.scene = scene; this.city = city; this.w = []; this.ms = {}; this.cores = 0; this.hide = new Set(); this.loose = []; this.ob = []; }
  post(kind, m) { this.w.find(w => w.kind === kind)?.k.postMessage(m); }
  stop() { this.w.forEach(w => { w.k.terminate(); w.near?.forEach(m => { m.removeFromParent(); m.dispose(); }); w.mesh.removeFromParent(); if (w.mesh.sets) w.mesh.children.forEach(m => m.dispose()); else w.mesh.geometry.dispose(); }); this.w = []; }
  start(q) {
    this.stop(); this.q = q;
    const cores = Math.max(1, (navigator.hardwareConcurrency || 4) - 1), nP = Math.min(Math.max(1, cores - 2), Math.ceil(q.peds / 2500)); this.hide.clear(); this.loose.length = 0;
    const blocks = this.city.blocks.map(b => [b.x0, b.x1, b.z0, b.z1]);
    const lanes = [];
    for (let i = 0; i <= G.cols; i++) for (const [o, dir] of [[2.2, -1], [6, -1], [-2.2, 1], [-6, 1]]) lanes.push({ axis: 1, at: roadX(i) + o, from: -EXT.z, len: EXT.z * 2, dir });
    for (let j = 0; j <= G.rows; j++) for (const [o, dir] of [[2.4, 1], [-2.4, -1]]) lanes.push({ axis: 0, at: roadZ(j) + o, from: -EXT.x, len: EXT.x * 2, dir });
    for (const l of lanes) { l.stops = []; const n = l.axis ? G.rows : G.cols, p = l.axis ? G.pz : G.px, m = (l.axis ? G.sz : G.ax) + 5.2; for (let k = 0; k <= n; k++) { const s = k * p - m; if (s > 4) l.stops.push(s); } }
    for (let i = 0; i < nP; i++) this.spawn('peds', this.pedMesh(Math.ceil(q.near / nP)), { blocks }, Math.floor(q.peds / nP), i);
    this.spawn('cars', this.carMesh(q.cars + 10), { lanes }, q.cars, 0);
    this.cores = this.w.length + 1; this.count = q.peds;
  }
  spawn(kind, mesh, data, n, id) {
    this.scene.add(mesh); let k;
    try { k = new Worker(new URL('./crowd.worker.js', import.meta.url)); } catch { return; }
    const w = { kind, mesh, k, busy: false, dt: 0, cur: null }; k.onmessage = e => { w.busy = false; this.ms[kind + id] = e.data.ms; w.cur = e.data.out; this.write(w); };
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
      fsHead: 'varying float vG;flat varying float vI;', color: `{float a=h11(vI),b=h11(vI+7.),d=h11(vI+13.);vec3 sh=.5+.5*cos(6.283*(a+vec3(0,.3,.6)));sh=mix(sh,vec3(dot(sh,vec3(.33))),.55)*mix(.25,.95,b);float rT=retro(wPos);sh=mix(sh,rPal(a+b)*.9,rT);vec3 pa=mix(vec3(.08,.1,.15),vec3(.34,.28,.2),d*d);pa=mix(pa,vec3(.6,.63,.66),rT);vec3 sk=mix(vec3(.72,.5,.38),vec3(.2,.11,.07),h11(vI+21.));vec3 hr=mix(vec3(.05,.035,.03),vec3(.42,.27,.13),pow(h11(vI+31.),2.));
        diffuseColor.rgb=vG<.5?sh:vG<2.5?pa:vG<4.5?sh*.92:vG<5.5?sk:hr;}` }), n);
    m.count = 0; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; return m;
  }
  // Six vehicles, each at three levels of detail; the closest ones have clear glass with seats and a driver behind it.
  carMesh(n) {
    const grp = new THREE.Group(); grp.sets = [];
    const p = glass => ({
      vsHead: 'attribute vec4 aI;attribute float aW;attribute vec4 iP;flat varying float vI;flat varying float vW;varying float vAo;varying vec3 vO;flat varying vec4 vP;uniform vec4 uWave;uniform vec3 uAx[6];float cS,cC;vec3 cA;\n' + DENT,
      vsn: 'cA=uAx[int(iP.x)];cS=0.;cC=1.;if(aW>.5){vec2 cd=normalize(instanceMatrix[2].xz);float ph=dot(instanceMatrix[3].xz,cd)/cA.z;ph=mod(ph,6.283185);cS=sin(ph);cC=cos(ph);objectNormal.yz=vec2(objectNormal.y*cC-objectNormal.z*cS,objectNormal.y*cS+objectNormal.z*cC);}if(iP.w>.5&&aW<.5){vec4 h=hurtAt(position,iP.w,iP.x);objectNormal=normalize(objectNormal+(crm(position*2.5+fract(iP.y*.618)*9.)+crm(position*6.))*.42*min(1.,dot(h,vec4(1))+step(4096.,iP.w)*.5));}',
      vs: 'vI=aI.x;vAo=aI.y/255.;vO=position;vP=iP;if(aW>.5){float cz=aW<1.5?cA.x:cA.y;vec2 q=transformed.yz-vec2(cA.z,cz);transformed.yz=vec2(q.x*cC-q.y*cS,q.x*cS+q.y*cC)+vec2(cA.z,cz);if(distance(instanceMatrix[3].xz,uWave.xy)<uWave.z){float sd=sign(position.x);vec2 e=vec2(transformed.x-sd*.78,transformed.y-cA.z);transformed.xy=vec2(sd*.66+e.y,cA.z*.5-e.x*sd*.6);}}vW=aW;if((aI.x==7.&&iP.z!=1.)||(aI.x==9.&&iP.z!=2.))transformed*=0.;' + CRUSH,
      fsHead: 'const int GLY[18]=int[18](31599,11415,29671,29647,23497,31183,31215,29266,31727,31695,11245,31015,31143,31140,23533,23469,18727,31716);\n' + DENT + 'flat varying float vI;flat varying float vW;varying float vAo;varying vec3 vO;flat varying vec4 vP;vec3 cE;float cR,cM,cK;\n' + '#ifndef RTL\n' + CARPAINT + '#endif\n',
      uniforms: { uAx: { value: TYPES.map(t => new THREE.Vector3(...AXLES[t])) } },
      color: `{float I=vI;float rT=retro(wPos);vec3 p=mix(carPaint(vP.y,vP.z,vP.x),rPal(vP.y*.37),rT),c=p;cE=vec3(0);cR=.2;cM=.25;cK=.0;bool side=abs(vO.x)>.8;
        if(I<.5){cK=.85;if(vP.z==1.&&side&&vO.y>.56&&vO.y<.7){vec2 q=floor(vec2(vO.z,vO.y)/.07);c=mod(q.x+q.y,2.)<.5?vec3(.85,.8,.62):vec3(.03);}
          if(vP.z==2.){if(side&&vO.y>.5&&vO.y<.8)c=vec3(.02,.05,.16);if(vO.y<.88&&abs(vO.z)>1.3&&!side)c=vec3(.7);}
          if(vP.x==5.)c=mix(c,vec3(.72,.68,.58),step(1.3,vO.y));}
        else if(I<1.5){c=vec3(.025);cR=.55;cM=0.;}else if(I<2.5){c=vec3(.012,.016,.018);
#ifdef RTL
cR=.04;
#else
cR=.17;
#endif
cM=0.;cK=1.;}else if(I<3.5){c=vec3(.022);cR=.9;cM=0.;}
        else if(I<4.5){c=vec3(.52,.53,.54);cR=.3;cM=.85;}else if(I<5.5){c=vec3(.2,.21,.22);cR=.08;cM=.6;cE=vec3(1.,.9,.7)*(.15+9.*uNight);}
        else if(I<6.5){c=vec3(.38,.015,.01);cR=.12;cM=.1;cE=vec3(1.,.05,.02)*(.12+3.6*uNight);}else if(I<7.5){c=vec3(.95,.85,.55);cE=vec3(1.,.78,.4)*(.3+2.*uNight);}
        else if(I<8.5){c=vec3(.07,.062,.055);cR=.85;cM=0.;}else if(I<9.5){float s=step(0.,vO.x),f=step(.5,fract(uTime*1.6+s*.5));c=mix(vec3(.04,.1,.6),vec3(.6,.04,.03),s);cE=c*f*7.;cR=.15;}
        else if(I<10.5){c=vec3(.8,.36,.03);cR=.2;cE=c*.15;}else if(I<11.5){c=vec3(.78,.77,.7);cM=0.;cR=.5;float ba=step(vO.z,0.),ty=vP.x,uP=ty<.5?mix(.46,.62,ba):ty<1.5?mix(.56,.78,ba):ty<2.5?mix(.45,.55,ba):ty<4.5?mix(ty<3.5?.5:.55,.62,ba):.52,x=vO.x;if(abs(x)>.27)x-=sign(x)*.45;
          float px=(ba>.5?-x:x)*14.5+3.,ci=floor(px);vec2 g=vec2(fract(px)*4.-.5,((vO.y-uP)/.12+.5)*7.-1.);if(length(vViewPosition)<34.&&ci>=0.&&ci<6.&&g.x>=0.&&g.x<3.&&g.y>=0.&&g.y<5.){int n=int(h21(vec2(ci+3.,mod(vP.y,97.)))*(ci<3.?7.99:9.99))+(ci<3.?10:0);if(((GLY[n]>>(int(g.y)*3+2-int(g.x)))&1)==1)c=vec3(.03,.05,.14);}
          else if(length(vViewPosition)>=34.&&abs(x)<.2)c*=.72;}
        else if(I<12.5){c=vP.x==4.?mix(vec3(.72,.71,.67),p*1.1,step(.55,h11(vP.y+2.))*step(abs(vO.y-1.7),.32)):vec3(.72,.69,.6);cR=.4;cM=0.;}
        else if(I<13.5){c=vec3(.3);cR=.35;cM=.9;}else if(I<14.5){vec2 q=vO.x*vO.x>1.4?vec2(vO.z,vO.y):vec2(vO.x,vO.y);q*=vec2(14.,22.);float o=step(.5,h21(floor(q)+floor(vP.y)))*step(.2,fract(q.x))*step(.15,fract(q.y));c=vec3(.02);cE=vec3(1.,.6,.12)*o*2.2;}
        else if(I<15.5){c=vec3(.008);cR=.95;cM=0.;}else if(I<16.5){c=vO.y>(vP.x==5.?1.95:vP.x>2.5?1.55:1.12)?mix(vec3(.5,.31,.22),vec3(.14,.08,.05),h11(vP.y+8.)):.12+.3*h33(vec3(vP.y,3.,1.));cR=.85;cM=0.;}else{c=vec3(.72);cR=.08;cM=1.;cK=.8;}
        float dirt=smoothstep(.75,.2,vO.y)*(.35+.5*fbm(vO.zy*5.+vP.y));if(I<.5){c=mix(c,vec3(.2,.17,.14),dirt*.35);cR+=dirt*.35;}
        if(vW>.5)cE+=rNeon(vP.y)*rT*.9;float ao=clamp(vAo,0.,1.);ao*=ao;c*=mix(.22,1.,ao);cK*=smoothstep(.2,.7,ao)*step(distance(wPos,wCam),160.);if(vP.w>.5){vec4 h=hurtAt(vO,vP.w,vP.x);float s=min(1.,dot(h,vec4(1))),bu=step(4096.,vP.w),n=fbm(vO.zy*3.+vO.x*2.3+vP.y);if(I<.5){float sc=step(.62,fbm(vO.zy*vec2(3.,19.)+vO.x*7.))*s;c=mix(c,vec3(.34,.33,.32),sc*.8);cR=mix(cR,.6,s*.7);cK*=1.-s*.6;}
          if(I>4.5&&I<7.5){cE*=1.-bu;if(s>.35){cE*=0.;c*=.3;}}
          if(bu>.5){c=mix(vec3(.018,.016,.015),vec3(.17,.075,.035),smoothstep(.5,.72,n)*.8);cR=.93;cM=.15;cK=0.;cE=vec3(1.,.2,.03)*pow(max(0.,fbm(vO.xz*4.+vO.y*3.+uTime*.15)-.5)*3.,3.)*.9;${glass ? 'discard;' : ''}}
          ${glass ? 'float cr=abs(vn(vO.zy*9.+vO.x*5.)-.5);c=mix(c,vec3(.75),smoothstep(.05,.0,cr)*step(.12,s));if(s>.45&&n>.5)discard;' : ''}}
        diffuseColor.rgb=c;${glass ? 'float fz=pow(1.-abs(dot(normalize(wPos-wCam),wNrm)),3.);diffuseColor.a=mix(.42,.95,fz);' : ''}}`,
      rough: 'roughnessFactor=cR;', metal: 'metalnessFactor=cM;', emissive: 'totalEmissiveRadiance+=cE;', rt: 'cK',
    });
    const ps = p(false), shade = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { uniforms: ps.uniforms, vsHead: ps.vsHead, vs: 'cA=uAx[int(iP.x)];cS=0.;cC=1.;' + ps.vs }); // so that a crushed car casts a crushed shadow
    const solid = std({ color: 0xffffff }, p(false)), glass = std({ color: 0xffffff, transparent: true, side: THREE.DoubleSide }, p(true));
    for (const t of TYPES) {
      const S = {}; for (const [l, cap] of [['near', 14], ['glass', 14], ['mid', 160], ['far', n]]) {
        const s = CARS[t][l], g = new THREE.BufferGeometry(); g.index = s.index; for (const k in s.attributes) g.setAttribute(k, s.attributes[k]); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4).setUsage(THREE.DynamicDrawUsage));
        const m = S[l] = new THREE.InstancedMesh(g, l === 'glass' ? glass : solid, cap); m.count = 0; m.frustumCulled = false; m.castShadow = l === 'near' || l === 'mid'; m.receiveShadow = true; if (l === 'near' || l === 'mid') m.customDepthMaterial = shade; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); grp.add(m);
      } grp.sets.push(S);
    }
    return grp;
  }
  writeCars(w) {
    const o = w.cur, sets = w.mesh.sets, cam = LOD.cam, c = cam.position, e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], q = this.q.car || [0, 40], cnt = sets.map(() => ({ near: 0, mid: 0, far: 0 })), H = [];
    let budget = q[2] || 0; const reach = (q[3] || 900) ** 2;
    const put = (x, y, z, dx, dz, k, ty, liv, id, L) => { // L: a car that has been thrown about, free to roll
      const px = x - c.x, pz = z - c.z, d = px * px + pz * pz + c.y * c.y * 0.6; if (d > reach) return; if (d > 2500 && px * fx + pz * fz < 0) return; if (d < 19600 && y < 1.5) H.push([d, x, z, dx, dz, ty, id, liv]);
      const S = sets[ty], C = cnt[ty]; let l = 'far'; if (d < q[0] * q[0] && budget > 0 && C.near < 14) { l = 'near'; budget--; } else if (d < q[1] * q[1] && C.mid < 160) l = 'mid'; const i = C[l]++, r = L ? L.roll : 0, cr = Math.cos(r), sr = Math.sin(r), h = L ? 0.75 : 0, pt = L ? L.pitch || 0 : 0, cp = Math.cos(pt), sp = Math.sin(pt);
      for (const m of l === 'near' ? [S.near, S.glass] : [S[l]]) { if (i >= m.instanceMatrix.count) continue; const M = m.instanceMatrix.array, P = m.geometry.attributes.iP.array, j = i * 16, ux = -dz * sr - dx * sp * cr, uy = cr * cp, uz = dx * sr - dz * sp * cr; M[j] = (dz * cr - dx * sp * sr) * k; M[j + 1] = sr * cp * k; M[j + 2] = (-dx * cr - dz * sp * sr) * k; M[j + 3] = 0; M[j + 4] = ux * k; M[j + 5] = uy * k; M[j + 6] = uz * k; M[j + 7] = 0; M[j + 8] = dx * cp * k; M[j + 9] = sp * k; M[j + 10] = dz * cp * k; M[j + 11] = 0; M[j + 12] = x - ux * h; M[j + 13] = y + h - uy * h; M[j + 14] = z - uz * h; M[j + 15] = 1; P[i * 4] = ty; P[i * 4 + 1] = id; P[i * 4 + 2] = liv; P[i * 4 + 3] = L ? L.wear || 0 : 0; }
    };
    for (const e of this.loose) put(e.x, e.y, e.z, e.dx, e.dz, 1, e.ty, e.liv, e.id, e);
    for (let a = 0; a < o.length; a += 7) { const v = o[a + 4], id = o[a + 5]; if (this.hide.has(id)) continue; put(o[a], this.lift?.(o[a], o[a + 1]) || 0, o[a + 1], o[a + 2], o[a + 3], Math.min(1, (v % 1) * 1.01), Math.floor(v) % 10, Math.floor(v / 10), id); }
    sets.forEach((S, t) => { for (const l of ['near', 'glass', 'mid', 'far']) { const m = S[l], n = Math.min(m.instanceMatrix.count, cnt[t][l === 'glass' ? 'near' : l]); m.count = n; m.visible = n > 0; if (n) for (const [b, s] of [[m.instanceMatrix, 16], [m.geometry.attributes.iP, 4]]) { b.clearUpdateRanges(); b.addUpdateRange(0, n * s); b.needsUpdate = true; } } });
    H.sort((a, b) => a[0] - b[0]); RU.uCarN.value = Math.min(H.length, MAXCARS); for (let i = 0; i < RU.uCarN.value; i++) { const [, x, z, dx, dz, ty, id, liv] = H[i]; RU.uCarA.value[i].set(x, z, dx, dz); RU.uCarB.value[i].set(ty, id, liv, 0); }
  }
  write(w) {
    if (w.kind === 'cars') return this.writeCars(w);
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
      {
        const dx = o[a + 2], dz = o[a + 3];
        M[k] = dz; M[k + 1] = 0; M[k + 2] = -dx; M[k + 5] = 1; M[k + 8] = dx; M[k + 9] = 0; M[k + 10] = dz; M[k + 12] = o[a]; M[k + 13] = G.curb; M[k + 14] = o[a + 1]; M[k + 15] = 1; P[i * 2] = o[a + 4]; P[i * 2 + 1] = o[a + 5];
      }
    }
    m.count = n; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.iP.needsUpdate = true;
  }
  update(dt, t, p) {
    for (const w of this.w) {
      w.dt += dt;
      if (!w.busy) { w.busy = true; w.k.postMessage({ dt: w.dt, t, x: p.x, y: p.y, z: p.z, r: this.q.range, ob: w.kind === 'cars' ? this.ob : null }); w.dt = 0; }
    }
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
