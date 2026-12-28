// Port Solace, drawn: facades, streets, rooftops, trees, water.
import * as THREE from '../vendor/three.module.min.js';
import { G, EXT, roadX, roadZ, rng } from './citydata.js';
import { planCrowns, buildCrowns, buildRoofLife, buildHills } from './skyline.js';
import { std, patch, merge, box, cyl, U } from './gfx.js';
import { statics } from './dress.js';
import { MAXCARS } from './rt.js';

const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S3 = new THREE.Vector3(), C = new THREE.Color(), Y = new THREE.Vector3(0, 1, 0);

/* Facades: windows, rooms behind them, brick, ledges and shopfronts all come from this shader. */
const FACADE = {
  vsHead: 'attribute vec4 iA;attribute float iS;varying vec3 vL;varying vec3 vSz;varying vec3 vON;flat varying vec4 vA;flat varying float vSt;\n',
  vs: 'vL=position;vON=normal;vSz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vA=iA;vSt=iS;',
  fsHead: /* glsl */`varying vec3 vL;varying vec3 vSz;varying vec3 vON;flat varying vec4 vA;flat varying float vSt;
  float gWin,gRgh,gMet;vec3 gEm;vec3 gN;
  float bar(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*smoothstep(b+w,b-w,x);}
  vec3 room(vec2 f,vec2 cs,vec3 vd,vec2 id,float sd,out float lit){
    float dep=cs.x*1.5+.8;vec3 o=vec3(f*cs,0.);vec3 r=vd/max(abs(vd),vec3(1e-4))*max(abs(vd),vec3(1e-4));
    vec3 lo=vec3(0),hi=vec3(cs,dep);vec3 t=(mix(lo,hi,step(0.,r))-o)/r;float m=min(t.x,min(t.y,t.z));vec3 q=o+r*m;
    float a=h21(id+sd),b=h21(id*1.7+sd+9.);lit=step(1.-mix(.16,.62,uNight),a);
    vec3 wall=mix(vec3(.62,.52,.4),mix(vec3(.35,.45,.5),vec3(.6,.34,.27),b),h21(id+3.3));
    vec3 c=wall;if(m==t.y)c=r.y>0.?vec3(.85):wall*.45;
    if(m==t.z){c=wall*.85;vec2 w=q.xy/cs;c=mix(c,wall*.3,bar(w.x,.15+.3*b,.4+.4*b,.02)*step(w.y,.36+.2*a));c=mix(c,vec3(.8,.7,.5),bar(w.x,.6,.85,.01)*bar(w.y,.5,.78,.01)*step(.5,b));}
    float fall=1.-.55*q.z/dep;vec3 lc=mix(vec3(1.,.72,.42),vec3(.85,.92,1.),step(.72,b));
    c*=lit>.5?lc*fall*1.25:vec3(.1,.12,.15)*fall;
    float cur=step(.62,h21(id+7.7+sd))*step(1.-.45*b,f.y);c=mix(c,vec3(.7,.64,.55)*(lit>.5?.75:.22),cur);
    return c;}
  `,
  color: /* glsl */`
  gWin=0.;gRgh=.9;gMet=0.;gEm=vec3(0);gN=vec3(0);
  float dist=length(wPos-wCam);float rT=retro(wPos);vec3 bc=mix(diffuseColor.rgb,rWall(diffuseColor.rgb),rT);float st=vSt,fh=vA.z,sd=vA.x;
  if(vON.y>.5){ // roof
    // six kinds of roof: gravel, pale membrane, patched tar, painted red-brown, planted, boarded; all grubby at the edges, some with standing water
    float n=fbm(wPos.xz*.6),g=vn(wPos.xz*9.),fd=exp(-dist*.012);vec2 rp=vL.xz*vSz.xz,hf=vSz.xz*.5-abs(rp);float ed=min(hf.x,hf.y),k=h11(sd*3.17+floor(vSz.x)*.13);
    vec3 grav=mix(vec3(.24,.225,.21),vec3(.36,.34,.31),h11(sd))*(.62+.5*n+.2*g*fd);bc=grav;
    if(k<.2){}
    else if(k<.42){vec2 q=abs(fract(rp/vec2(2.4,9.))-.5);bc=vec3(.56,.55,.52)*(.72+.42*n)*(1.-.22*step(.485,q.x)*fd)*(1.-.18*step(.495,q.y)*fd);}
    else if(k<.62){vec2 c=floor(rp/vec2(4.2,3.1));float a=h21(c+sd);bc=vec3(.095,.095,.1)*(.7+.6*n)*(1.+.7*step(.72,a))*(1.+.5*step(a,.14));gRgh=.62;vec2 q=abs(fract(rp/vec2(4.2,3.1))-.5);bc*=1.-.4*step(.488,max(q.x,q.y))*fd;}
    else if(k<.76)bc=vec3(.34,.145,.095)*(.68+.55*n+.12*g*fd);
    else if(k<.89&&vSz.y<95.){float pth=min(abs(rp.x+sin(rp.y*.35)*1.2),abs(rp.y));bc=mix(vec3(.12,.19,.05),vec3(.27,.31,.1),fbm(rp*.45+sd))*(.65+.6*vn(rp*5.)*fd+.2*n);bc=mix(grav*1.25,bc,smoothstep(.7,.9,pth)*smoothstep(1.,1.25,ed));}
    else if(min(vSz.x,vSz.z)<34.){float pl=floor(rp.x/.22);vec3 wd=mix(vec3(.3,.185,.1),vec3(.42,.28,.16),h11(pl+sd))*(.75+.4*n)*(1.-.45*step(.88,fract(rp.x/.22))*fd);bc=mix(grav,wd,step(1.3,ed));}
    float pud=smoothstep(.6,.68,fbm(wPos.xz*.16+sd*3.))*step(.8,ed)*step(k,.62);bc*=1.-.42*pud;gRgh=mix(gRgh,.1,pud);
    bc*=mix(.6,1.,smoothstep(0.,1.5,ed+n*.6));bc=mix(bc,rWall(diffuseColor.rgb*1.3)*(.62+.3*n),rT*.75);
  }else{
    float X=abs(vON.x)>.5?vL.z*vSz.z:vL.x*vSz.x;float W=abs(vON.x)>.5?vSz.z:vSz.x;
    float hB=wPos.y;                             // height above the street
    float nW=max(1.,floor(W/vA.w));float cw=W/nW;
    vec2 uv=vec2((X+W*.5)/cw,hB/fh);vec2 id=floor(uv),f=fract(uv);vec2 aa=fwidth(vec2(X/cw,hB/fh))*.75+1e-4;
    float far=smoothstep(.16,.52,max(aa.x,aa.y));
    vec4 w=st<.5?vec4(.27,.73,.2,.74):st<1.5?vec4(.24,.76,.12,.86):st<2.5?vec4(.035,.965,.03,.8):st<3.5?vec4(.1,.9,.26,.82):vec4(.2,.8,.1,.9);
    float top=vL.y>0.?0.:0.;float fromTop=(1.-vL.y)*vSz.y;
    float solid=smoothstep(.62,.58,fromTop);
    float win=bar(f.x,w.x,w.y,aa.x)*bar(f.y,w.z,w.w,aa.y);float avg=(w.y-w.x)*(w.w-w.z);
    win=mix(win,avg,far)*(1.-solid);
    // wall material
    vec3 wall=bc;float fine=exp(-dist*.028);
    float stain=fbm(vec2(X*.35+sd,hB*.07));wall*=.78+.42*stain;
    if(st<.5){vec2 b=vec2(X*4.2,hB*13.);vec2 bw=fwidth(b);float finB=fine*smoothstep(.6,.22,max(bw.x,bw.y));b.x+=.5*mod(floor(b.y),2.);vec2 bi=floor(b),bf=fract(b);float mort=max(smoothstep(.93,.99,bf.x),smoothstep(.84,.95,bf.y));
      wall*=mix(1.,.82+.36*h21(bi),finB);wall=mix(wall,vec3(.55,.5,.45)*.8,mort*.55*finB);
      float lint=bar(f.x,w.x-.05,w.y+.05,aa.x)*(bar(f.y,w.w,w.w+.08,aa.y)+bar(f.y,w.z-.06,w.z,aa.y));wall=mix(wall,vec3(.7,.64,.55),lint*.75*(1.-far));}
    else if(st<1.5){float pil=1.-bar(f.x,.12,.88,aa.x);wall*=1.+.16*pil*(1.-far);float sp=1.-bar(f.y,w.z,w.w,aa.y);wall=mix(wall,wall*vec3(.62,.6,.6),sp*(1.-pil)*(1.-far)*.8);
      wall=mix(wall,vec3(.72,.52,.25),bar(f.y,.93,.985,aa.y)*(1.-pil)*step(.7,h11(sd))*(1.-far));}
    else if(st<2.5){wall=mix(wall*.55,vec3(.2),.4);}
    else if(st<3.5){vec2 j=abs(f-.5);wall*=1.-.22*smoothstep(.47,.5,max(j.x,j.y))*(1.-far);}
    else{float pil=1.-bar(f.x,.14,.86,aa.x);wall*=1.+.2*pil*(1.-far);wall=mix(wall,vec3(.85,.6,.26),bar(fromTop,.6,1.6,.1));}
    float band=st<2.?step(mod(id.y,st<.5?99.:9.),.5)*bar(f.y,-.1,.1,aa.y):0.;wall=mix(wall,wall*1.3+.04,band*(1.-far));
    wall=mix(wall,wall*1.18,solid);
    // tomorrow's walls: smooth enamel, chrome belts, tubes of light
    float tube=0.;if(rT>0.){float fl=mod(id.y,4.);wall=mix(wall,bc*(.86+.2*stain),rT);float belt=step(fl,.5)*bar(f.y,-.1,.13,aa.y)*(1.-far);wall=mix(wall,vec3(.6,.64,.66),belt*rT);tube=(step(fl,.5)*bar(f.y,.0,.045,aa.y)*(1.-far*.6)+bar(fromTop,.2,.62,.06))*rT;}
    // window: glass, frame, and a room with depth behind it
    vec2 wf=(f-w.xz)/(w.yw-w.xz);
    float fr=1.-bar(wf.x,.05,.95,aa.x*2.)*bar(wf.y,.04,.96,aa.y*2.);if(st<1.5)fr=max(fr,bar(wf.y,.47,.53,aa.y*2.));if(st>2.5&&st<3.5)fr=max(fr,bar(wf.x,.48,.52,aa.x*2.));
    fr*=(1.-far);
    vec3 T=abs(vON.x)>.5?vec3(0,0,1):vec3(1,0,0);vec3 v=normalize(wPos-wCam);vec3 vd=vec3(dot(v,T),v.y,dot(v,-vON));
    float lit;vec3 rm;float fres=pow(1.-clamp(vd.z,0.,1.),4.);
    if(uRooms>.5&&dist<260.&&far<.9){rm=room(clamp(wf,.01,.99),vec2(cw,fh)*(w.yw-w.xz),vd,id,sd,lit);}
    else{float a=h21(id+sd);lit=step(1.-mix(.16,.62,uNight),a);rm=lit*mix(vec3(1.,.72,.42),vec3(.85,.92,1.),step(.72,h21(id*1.7+sd+9.)))*.42+.02;}
    vec3 mean=vec3(1.,.77,.52)*mix(.16,.62,uNight)*.4;rm=mix(rm,mean,far);
    vec3 glass=st>1.5&&st<2.5?bc*.75:vec3(.05,.065,.075);
    // street level: shopfronts and awnings
    if(hB<fh&&vA.y>.5){float s2=floor((X+W*.5)/(W/max(1.,floor(W/7.))));float hu=h21(vec2(s2,sd));float sw=W/max(1.,floor(W/7.));float sx=fract((X+W*.5)/sw);
      win=bar(sx,.06,.94,aa.x)*bar(hB,.45,2.75,.03);wall=mix(vec3(.16,.14,.13),wall,.35);
      vec3 sc=.5+.5*cos(6.283*(hu+vec3(0,.33,.62)));sc=mix(sc,vec3(.75,.68,.55),.45);
      float aw=bar(sx,.04,.96,aa.x)*bar(hB,2.8,3.35,.03);float str=step(.5,fract(sx*9.));wall=mix(wall,mix(sc,vec3(.86,.82,.74),str*step(.5,h11(hu*91.)))*.8,aw);
      gEm+=sc*aw*uNight*.55;wf=vec2(sx,hB/fh);fr=1.-bar(fract(sx*3.),.03,.97,.02);float l2;if(uRooms>.5&&dist<130.){rm=room(clamp(vec2(sx,(hB-.45)/2.3),.01,.99),vec2(sw,2.6),vd,vec2(s2+40.,3.),sd,l2);rm=max(rm,rm*2.4*(1.-l2))*mix(vec3(1.15,.95,.7),sc*1.4,.25);
        // goods on shelves a metre behind the glass: rows of boxes, jars and folded things in the shop's own few colours, softened with distance
        vec2 sp=vec2(X+vd.x/max(vd.z,.25)*.9,hB+vd.y/max(vd.z,.25)*.9);float rw=floor((sp.y-.5)/.52),ry=fract((sp.y-.5)/.52)*.52,wd=mix(.16,.42,h21(vec2(rw+s2*7.,sd)));float it=floor(sp.x/wd),ix=fract(sp.x/wd)*wd,q1=h21(vec2(it+s2*31.,rw+sd)),q2=h21(vec2(it*1.7+9.,rw*3.+sd)),ht=mix(.16,.4,q1);
        float inr=step(0.,rw)*step(rw,hu<.3?0.:hu<.5?1.:3.),sf=1.-smoothstep(22.,60.,dist);vec3 c1=sc*.8,c2=mix(vec3(.82,.78,.7),sc,.18),c3=mix(vec3(.2,.17,.15),sc,.25),pc=q2<.4?c1:q2<.75?c2:c3;
        float jar=step(.6,h21(vec2(rw,s2+sd))),hw=wd*.5-.025-jar*.05*smoothstep(ht*.6,ht*.75,ry),ob=step(abs(ix-wd*.5),hw)*step(.03,ry)*step(ry,ht)*step(.16,q2+q1*.5),lab=step(abs(ry-ht*.45),ht*.13)*step(abs(ix-wd*.5),hw*.8);
        vec3 gd=mix(rm*.45,pc*(.55+.45*smoothstep(0.,.05,ix)*smoothstep(0.,.05,wd-ix))*mix(1.,1.35,lab),ob);gd=mix(gd,vec3(.36,.25,.16),step(ry,.03));rm=mix(rm,gd*(.4+.75*smoothstep(-.1,.52,ry)*.6+.25),inr*.85*sf);}
      else rm=mix(vec3(.95,.66,.36),sc,.35)*.6;rm*=mix(1.7,1.25,uNight);lit=1.;}
    fr*=win;gWin=win*(1.-fr);
    vec3 face=mix(wall,wall*.35+.05,fr*(st<2.5&&st>1.5?1.:.55));
    // recess shadow under lintels
    if(st<1.9||st>2.9)rm*=1.-.5*smoothstep(.8,1.,wf.y);
    bc=mix(face,glass*.35,gWin);
    gRgh=mix(st>3.5?.55:.88,mix(.07,.2,h21(id+sd)*.6),gWin);gMet=gWin*(st>1.5&&st<2.5?.82:.35);
    if(gWin>.01&&st>1.5&&st<2.5)bc=mix(bc,vec3(dot(glass,vec3(.33)))*.5+glass*.9,gWin);
    if(vSz.y>55.&&st>1.5){float mm=13.+floor(h11(sd*1.3)*9.),mec=step(abs(mod(id.y,mm)-mm+1.),.5)*(1.-rT);gWin*=1.-mec;bc=mix(bc,wall*(.32+.3*step(.5,fract(hB*2.6))*exp(-dist*.004)),mec);} // plant floors break up the tall ones
    if(wPos.y>70.)gEm+=bc*(h11(sd*2.7)<.6?vec3(1.,.66,.36):vec3(.45,.8,1.))*uNight*1.1*exp(-fromTop*.055)*step(.35,h11(sd*4.1))*(1.-gWin); // floodlit tops
    gEm+=rm*gWin*(1.-fres*.7)*mix(.3,1.15,uNight)*(st>1.5&&st<2.5?.55:.85);
    gN=(h33(vec3(id,sd))-.5)*.035*gWin*(1.-far);
    bc*=mix(.62,1.,smoothstep(0.,26.,hB));                       // canyon occlusion
    gEm+=vec3(1.,.62,.3)*uNight*.12*exp(-hB*.16)*(1.-gWin)*bc*4.; // street light spill
    gEm+=rNeon(sd)*tube*(1.-gWin)*(1.1+2.2*uNight);
    if(st>3.5)gEm+=vec3(1.,.66,.3)*uNight*.9*exp(-mod(hB,1e4)*0.)*bar(fromTop,.0,1.8,.2);
  }
  diffuseColor.rgb=bc;`,
  rough: 'roughnessFactor=gRgh;', metal: 'metalnessFactor=gMet;',
  normal: 'normal=normalize(normal+gN);', emissive: 'totalEmissiveRadiance+=gEm;', rt: 'gWin*step(distance(wPos,wCam),700.)',
};

const h2 = n => { const x = Math.sin(n * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
function inst(geo, mat, n, cast = true, recv = true) {
  const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.count = n; m.castShadow = cast; m.receiveShadow = recv; m.frustumCulled = false; m.matrixAutoUpdate = false; return m;
}
const put = (m, i, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0) => m.setMatrixAt(i, M4.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, ry), S3.set(sx, sy, sz)));

function sectors(m, size = 330) {
  const by = new Map(), A = m.instanceMatrix.array;
  for (let i = 0; i < m.count; i++) { const k = Math.floor(A[i * 16 + 12] / size) + ',' + Math.floor(A[i * 16 + 14] / size); if (!by.has(k)) by.set(k, []); by.get(k).push(i); }
  return [...by.values()].map(ids => {
    const g = new THREE.BufferGeometry(); g.index = m.geometry.index;
    for (const [n, a] of Object.entries(m.geometry.attributes)) {
      if (!a.isInstancedBufferAttribute) { g.setAttribute(n, a); continue; }
      const q = new Float32Array(ids.length * a.itemSize); ids.forEach((i, o) => { for (let e = 0; e < a.itemSize; e++) q[o * a.itemSize + e] = a.array[i * a.itemSize + e]; }); g.setAttribute(n, new THREE.InstancedBufferAttribute(q, a.itemSize));
    }
    const s = new THREE.InstancedMesh(g, m.material, ids.length); ids.forEach((i, o) => { m.getMatrixAt(i, M4); s.setMatrixAt(o, M4); if (m.instanceColor) { m.getColorAt(i, C); s.setColorAt(o, C); } });
    s.castShadow = m.castShadow; s.receiveShadow = m.receiveShadow; s.renderOrder = m.renderOrder; Object.assign(s.userData, m.userData); s.matrixAutoUpdate = false; s.computeBoundingSphere(); return s;
  });
}

const GLOWV = 'attribute float glow;varying float vG;\n';
const GLOWMAT = (o, k) => std({ vertexColors: true, ...o }, { vsHead: GLOWV, vs: 'vG=glow;', fsHead: 'varying float vG;', emissive: `totalEmissiveRadiance+=vColor.rgb*vG*${k};` });

function boxesMesh(list) {
  const g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  // unused floor faces are dropped
  g.setIndex([...g.index.array].filter((_, i) => { const f = (i / 6) | 0; return f !== 3; }));
  const iA = new Float32Array(list.length * 4), iS = new Float32Array(list.length);
  const m = inst(g, std({ color: 0xffffff }, FACADE), list.length);
  list.forEach((b, i) => {
    put(m, i, (b.x0 + b.x1) / 2, b.y0, (b.z0 + b.z1) / 2, b.x1 - b.x0, b.y1 - b.y0, b.z1 - b.z0);
    m.setColorAt(i, C.set(b.col)); iA.set([b.seed % 97, b.shops ?? 1, b.fh, b.ww], i * 4); iS[i] = b.style;
  });
  g.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(iS, 1));
  return m;
}

function groundMat() {
  return std({ color: 0x3a3b3d, roughness: 0.9 }, {
    fsHead: `float gW;vec3 gE;\n#ifndef RTL\nuniform vec4 uCarA[${MAXCARS}],uCarB[${MAXCARS}];uniform int uCarN;\n#endif\n`,
    color: /* glsl */`{
    vec2 pt=vec2(${G.px}.,${G.pz}.);vec2 w=wPos.xz;vec2 r=(fract(w/pt+vec2(${G.cols % 2 ? .5 : 0}.,${G.rows % 2 ? .5 : 0}.)+.5)-.5)*pt; // offset from nearest road centre
    float D=length(wPos-wCam),fade=exp(-D*.006);bool avX=abs(r.x)<${G.ax}.,avZ=abs(r.y)<${G.sz}.;
    float n=fbm(w*.25),g=vn(w*14.);vec3 a=vec3(.105,.107,.112)*(.72+.5*n+.2*g*fade);
    a*=1.-.25*smoothstep(.5,.62,fbm(w*.07+4.));                                        // patches
    float cr=abs(fbm(w*.5+20.)-.5);a*=1.-.35*smoothstep(.012,.0,cr)*fade;
    vec3 pw=vec3(.72,.7,.65)*(.65+.35*vn(w*6.)),py=vec3(.78,.55,.16)*(.7+.3*vn(w*6.));float aw=fwidth(w.x)+fwidth(w.y);
    float sx=smoothstep(.09+aw,.09,abs(abs(r.x)-.18)),sz=smoothstep(.09+aw,.09,abs(abs(r.y)-.18));
    bool cross_=avX&&avZ;
    if(!cross_){
      if(avX){float dz=abs(r.y)-${G.sz}.;a=mix(a,py,sx*step(4.6,dz));a=mix(a,pw,smoothstep(.08+aw,.08,abs(abs(r.x)-4.2))*step(.5,fract(w.y/9.))*step(4.6,dz));
        a=mix(a,pw,step(.8,dz)*step(dz,3.8)*step(.45,fract(w.x/1.25))*step(abs(r.x),12.));a=mix(a,pw,step(4.4,dz)*step(dz,4.8)*step(abs(r.x),8.6));}
      else if(avZ){float dx=abs(r.x)-${G.ax}.;a=mix(a,py,sz*step(4.6,dx));
        a=mix(a,pw,step(.8,dx)*step(dx,3.8)*step(.45,fract(w.y/1.25))*step(abs(r.y),9.));a=mix(a,pw,step(4.4,dx)*step(dx,4.8)*step(abs(r.y),6.));}
    }
    vec2 mh=fract(w/vec2(27.,31.))-.5;mh*=vec2(27.,31.);float ml=length(mh);a=mix(a,vec3(.07)*(1.+step(.5,fract(ml*6.))),smoothstep(.42,.38,ml));
    gW=smoothstep(.56,.72,fbm(w*.045+vec2(3.,8.)))*.9;a*=1.-.45*gW;
    vec2 edge=abs(w)-vec2(${EXT.x}.,${EXT.z}.);if(max(edge.x,edge.y)>0.){vec2 q=abs(fract(w/2.4)-.5);a=vec3(.3,.27,.24)*(.7+.4*n)*(1.-.25*smoothstep(.47,.5,max(q.x,q.y))*fade);gW=0.;}
    // pools of lamp light
    vec2 lp=vec2(avX?abs(r.x)-${G.ax}.:(fract(w.x/22.)-.5)*22.,avX?(fract(w.y/22.)-.5)*22.:abs(r.y)-${G.sz}.);
    gE=vec3(1.,.66,.34)*uNight*exp(-dot(lp,lp)*.022)*a*5.5;
    // the dark under each car
    if(D<140.)for(int i=0;i<uCarN;i++){vec4 p=uCarA[i];vec2 q=w-p.xy;if(dot(q,q)>46.)continue;float ty=uCarB[i].x;vec2 h=ty>4.5?vec2(1.2,5.7):ty>3.5?vec2(1.,3.4):vec2(.86,2.2);vec2 e=abs(vec2(dot(q,vec2(p.w,-p.z)),dot(q,p.zw)))-h;float s=length(max(e,0.))+min(max(e.x,e.y),0.);float o=1.-.86*smoothstep(.55,-.35,s);a*=o;gE*=o;}
    float rT=retro(wPos);if(rT>0.){float ln=avX&&!cross_?smoothstep(.12+aw,.08,abs(abs(r.x)-8.7)):avZ&&!cross_?smoothstep(.12+aw,.08,abs(abs(r.y)-6.4)):0.;a=mix(a,a*vec3(.85,1.12,1.2)+vec3(.012,.02,.024),rT);gE+=vec3(.1,1.,.9)*ln*rT*(.7+1.3*uNight);}
    diffuseColor.rgb=a;}`,
    rough: 'roughnessFactor=mix(.88,.06,gW);', emissive: 'totalEmissiveRadiance+=gE;', rt: 'gW*step(distance(wPos,wCam),500.)',
    normal: 'normal=normalize(mix(normal+ (vn(wPos.xz*20.)-.5)*.05,normal,gW));',
  });
}

export function buildView(scene, city, q) {
  const R = rng(4242), group = new THREE.Group(); scene.add(group);
  const casters = [];
  const crowns = planCrowns(city);
  /* buildings and the far shore */
  const bm = boxesMesh(city.boxes); group.add(bm); casters.push(bm); bm.renderOrder = 1; bm.userData.solid = true;
  const shore = [];
  for (let i = 0; i < 520; i++) {
    const a = R() * Math.PI * 2, r = 1250 + R() * 900, x = Math.cos(a) * r * 1.12, z = Math.sin(a) * r;
    const w = 24 + R() * 40, h = 14 + R() * R() * 150 * (0.4 + 0.6 * Math.abs(Math.sin(a * 2.5)));
    shore.push({ x0: x - w / 2, x1: x + w / 2, y0: 0, y1: h, z0: z - w / 2, z1: z + w / 2, style: [0, 1, 2, 3][(R() * 4) | 0], col: [0x9c7a64, 0xb9a88e, 0x5a7383, 0xa9a59b][(R() * 4) | 0], fh: 4, ww: 3, seed: R() * 90, shops: 0 });
  }
  // the taller ones over there step back and carry spires
  { const r2 = rng(88); for (const b of [...shore]) if (b.y1 > 48 && r2() < 0.5) { let c = b; for (let k = 0; k < 1 + r2() * 2.4; k++) { const f = 0.14 + r2() * 0.1, w = c.x1 - c.x0, d = c.z1 - c.z0; c = { ...b, x0: c.x0 + w * f, x1: c.x1 - w * f, z0: c.z0 + d * f, z1: c.z1 - d * f, y0: c.y1, y1: c.y1 + 9 + r2() * 26 }; shore.push(c); } if (r2() < 0.18) { const x = (c.x0 + c.x1) / 2, z = (c.z0 + c.z1) / 2; shore.push({ ...b, x0: x - 1.6, x1: x + 1.6, z0: z - 1.6, z1: z + 1.6, y0: c.y1, y1: c.y1 + 20 + r2() * 30 }); } } }
  buildHills(group);
  const sm = boxesMesh(shore); sm.castShadow = false; group.add(sm); sm.renderOrder = 1; sm.userData.solid = true;
  const land = new THREE.Mesh(new THREE.RingGeometry(1130, 2500, 64).rotateX(-Math.PI / 2), std({ color: 0x5a5f4c, roughness: 1 })); land.position.y = -0.6; group.add(land);

  /* streets, sidewalks, parks */
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(EXT.x * 2 + 44, EXT.z * 2 + 44).rotateX(-Math.PI / 2), groundMat()); gr.receiveShadow = true; group.add(gr); gr.renderOrder = 2; gr.userData.solid = true;
  const wallG = new THREE.Mesh(new THREE.BoxGeometry(EXT.x * 2 + 45, 5, EXT.z * 2 + 45).translate(0, -2.55, 0), std({ color: 0x6d655a })); group.add(wallG);
  const slab = inst(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), std({ color: 0xffffff, roughness: 0.92 }, {
    color: /* glsl */`{vec2 w=wPos.xz;float D=length(wPos-wCam),fd=exp(-D*.012);float n=fbm(w*.4);
      if(vColor.g>vColor.r*1.25){ // grass
        float p=fbm(w*.09);vec3 g=mix(vec3(.13,.2,.055),vec3(.25,.3,.09),p)*(.6+.6*vn(w*7.)*fd+.3*n);
        float path=abs(sin(w.x*.055+sin(w.y*.04)*1.4)*18.-w.y*.0);path=min(path,abs(sin(w.y*.075+sin(w.x*.05))*13.));g=mix(vec3(.5,.42,.31)*(.8+.3*n),g,smoothstep(1.3,1.7,path));diffuseColor.rgb=g;}
      else{vec2 q=abs(fract(w/1.5)-.5);vec3 c=diffuseColor.rgb*(.72+.42*n+.1*h21(floor(w/1.5)));c*=1.-.32*smoothstep(.475,.5,max(q.x,q.y))*fd;c*=1.-.3*smoothstep(.93,.97,vn(w*1.7))*fd;diffuseColor.rgb=c;}}`,
    emissive: `{vec2 w=wPos.xz;vec2 pt=vec2(${G.px}.,${G.pz}.);vec2 r=abs((fract(w/pt+.5)-.5)*pt)-vec2(${G.ax}.,${G.sz}.);vec2 lp=r.x<r.y?vec2(r.x-1.,(fract(w.y/22.)-.5)*22.):vec2((fract(w.x/22.)-.5)*22.,r.y-1.);totalEmissiveRadiance+=vec3(1.,.66,.34)*uNight*exp(-dot(lp,lp)*.03)*diffuseColor.rgb*2.;}`,
  }), city.blocks.length, false);
  city.blocks.forEach((b, i) => {
    put(slab, i, (b.x0 + b.x1) / 2, -0.3, (b.z0 + b.z1) / 2, b.x1 - b.x0, 0.3 + G.curb, b.z1 - b.z0);
    slab.setColorAt(i, C.set(b.type === 1 ? 0x5f8a3a : b.type === 2 ? 0xb8a688 : b.type === 3 ? 0x84776a : 0x8d8a84));
  }); group.add(slab);

  /* trims: parapets, cornices, fire escapes, bulkheads, billboards */
  const T = []; const trim = (x0, y0, z0, x1, y1, z1, c) => T.push([x0, y0, z0, x1, y1, z1, c]);
  const props = city.props = []; const tanks = [], acs = [], ducts = [], dishes = [], stairs = [], hydr = [], lights = [], masts = [], signs = [], trees = []; let tankN = 0;
  const C2 = (c, k) => { C.set(c).multiplyScalar(k); return C.getHex(); };
  for (const { b, last, ins, bare } of city.roofs) {
    const pw = 0.35, ph = b.style === 2 ? 0.5 : 0.95, o = b.style === 0 && !bare ? 0.22 : 0.15, y = b.y1, c = C2(b.col, b.style === 2 ? 0.5 : 0.95);
    const cw = 0.35;
    trim(b.x0 - o, y - cw, b.z0 - o, b.x1 + o, y + 0.12, b.z0 + pw, c); trim(b.x0 - o, y - cw, b.z1 - pw, b.x1 + o, y + 0.12, b.z1 + o, c);
    trim(b.x0 - o, y - cw, b.z0, b.x0 + pw, y + 0.12, b.z1, c); trim(b.x1 - pw, y - cw, b.z0, b.x1 + o, y + 0.12, b.z1, c);
    if (bare || !last) continue;
    const w = b.x1 - b.x0, d = b.z1 - b.z0, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2, cr = crowns.get(b), keep = [acs, ducts, dishes, signs].map(l => l.length);
    if (w > 11 && d > 11) {
      const bx = cx + (R() - 0.5) * (w - 10), bz = cz + (R() - 0.5) * (d - 10);
      const s = { x0: bx - 2.2, x1: bx + 2.2, y0: y, y1: y + 3, z0: bz - 1.8, z1: bz + 1.8, prop: 1 }; if (!cr) { city.insert(s);
      trim(s.x0, y, s.z0, s.x1, y + 3, s.z1, C2(b.col, 0.8)); trim(s.x0 - 0.2, y + 3, s.z0 - 0.2, s.x1 + 0.2, y + 3.15, s.z1 + 0.2, 0x3a3835); trim(bx - 0.5, y, s.z1, bx + 0.5, y + 2.1, s.z1 + 0.06, 0x7a3324); }
    }
    const spot = () => [cx + (R() - 0.5) * (w - 5), cz + (R() - 0.5) * (d - 5)];
    if (b.y1 < 95 && b.style !== 2 && R() < 0.62 && w > 9 && d > 9) { const [x, z] = spot(); const t = [x, y, z, 0.85 + R() * 0.4]; tankN++; if (!cr) tanks.push(t); }
    for (let k = 0; k < 2 + R() * 4; k++) { const [x, z] = spot(); acs.push([x, y, z, R() < 0.5 ? 0 : Math.PI / 2, 0.8 + R() * 0.7]); }
    { const e = h2(b.seed), at = (k, w1) => [b.x0 + 3 + h2(b.seed + k) * (w - 6), y, b.z0 + 3 + h2(b.seed + k + 0.5) * (d - 6), ((h2(b.seed + k + 0.2) * 4) | 0) * Math.PI / 2, w1, e]; if (w > 12 && d > 12) { if (e < 0.4) ducts.push(at(1, 1)); if (e > 0.45) dishes.push(at(2, 1)); } }
    if (R() < 0.12 && b.y1 < 60) for (let k = 0; k < 7; k++) { spot(); R(); } // (rooftop trees stood here; the draws stay so the rest of the city keeps its place)
    if (b.y1 > 120) { const t = 14 + R() * 24; if (!cr) masts.push([cx, y, cz, t]); else if (cr.k === 'copper' || cr.k === 'dome' || cr.k === 'needle') masts.push([cx, y + cr.H * 0.97, cz, t * 0.45]); }
    if (b.y1 > 24 && b.y1 < 75 && R() < 0.17 && w > 12) signs.push([cx, y, R() < 0.5 ? b.z0 + 1 : b.z1 - 1, 0, w * 0.7, (R() * 6) | 0]);
    if (cr) [acs, ducts, dishes, signs].forEach((l, i) => { l.length = keep[i]; });
    if (b.style === 0 && b.y0 === 0) { // fire escape on one street face
      const s = R() < 0.5 ? -1 : 1, z = s < 0 ? b.z0 : b.z1, x = cx + (R() - 0.5) * w * 0.4;
      const m = Math.max(1, Math.floor(w / b.ww)), cw1 = w / m, xe = b.x0 + (Math.round((x - b.x0) / cw1 - 0.5) + 0.5) * cw1; for (let f = 1; f * b.fh < b.y1 - 2; f++) stairs.push([xe, f * b.fh + 0.05, z, s < 0 ? Math.PI : 0, 1, 0.5]);
    }
  }
  { // water tanks: a quarter of the roofs that could have one, as far from each other as that allows
    const all = tanks.splice(0), want = Math.round(tankN * 0.25), gap = []; for (let D = 400; D > 30 && tanks.length < want; D *= 0.93) for (const t of all) if (tanks.length < want && !tanks.includes(t) && tanks.every(o => Math.hypot(o[0] - t[0], o[2] - t[2]) > D)) { tanks.push(t); gap[0] = D; }
    tanks.forEach(([x, y, z]) => city.insert({ x0: x - 1.5, x1: x + 1.5, y0: y + 2.4, y1: y + 6, z0: z - 1.5, z1: z + 1.5, prop: 1 })); city.tankInfo = [tankN, tanks.length, Math.round(gap[0])];
  }
  // the foundry yard: cranes and containers (boss arena)
  const yard = city.blocks.find(b => b.type === 3), yx = (yard.x0 + yard.x1) / 2, yz = (yard.z0 + yard.z1) / 2;
  city.yard = { x: yx, z: yz };
  for (const [ax, az] of [[-34, -24], [34, 24], [-34, 24], [34, -24]]) {
    const x = yx + ax, z = yz + az, s = { x0: x - 1.6, x1: x + 1.6, y0: 0, y1: 58, z0: z - 1.6, z1: z + 1.6 };
    city.insert(s); for (let k = 0; k < 29; k++) { trim(s.x0, k * 2, s.z0, s.x1, k * 2 + 0.25, s.z1, 0xc8792a); }
    for (const [a, c] of [[-1.6, -1.6], [1.3, -1.6], [-1.6, 1.3], [1.3, 1.3]]) trim(x + a, 0, z + c, x + a + 0.3, 58, z + c + 0.3, 0xd8862e);
    const jx = { x0: x - 16, x1: x + 16, y0: 58, y1: 60, z0: z - 1, z1: z + 1 }; city.insert(jx); trim(jx.x0, 58, jx.z0, jx.x1, 58.4, jx.z1, 0xd8862e); trim(jx.x0, 59.7, z - 0.2, jx.x1, 60, z + 0.2, 0xd8862e);
    for (let k = -16; k < 16; k += 2) trim(x + k, 58, z - 0.15, x + k + 0.2, 60, z + 0.15, 0xc8792a);
    trim(x - 1.3, 55, z + 1.6, x + 1.3, 58, z + 3.6, 0xe5d9bf);
  }
  for (let k = 0; k < 14; k++) {
    const side = k % 2 ? 1 : -1, x = yx - 30 + (k >> 1) * 10, z = yz + side * 24.5, n = 1 + ((R() * 2.2) | 0);
    for (let e = 0; e < n; e++) { trim(x - 3, G.curb + e * 2.6, z - 1.25, x + 3, G.curb + e * 2.6 + 2.5, z + 1.25, [0x9c3d2a, 0x2e6a70, 0xc08a35, 0x54606a][(R() * 4) | 0]); }
    city.insert({ x0: x - 3, x1: x + 3, y0: 0, y1: G.curb + n * 2.6, z0: z - 1.25, z1: z + 1.25, prop: 1 });
  }
  const tm = inst(new THREE.BoxGeometry(1, 1, 1), std({ color: 0xffffff, roughness: 0.8 }, { color: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.6,.54)*(.45+dot(diffuseColor.rgb,vec3(.8))),retro(wPos))*(.8+.35*fbm(wPos.xz*.8+wPos.y));' }), T.length);
  T.forEach((t, i) => { put(tm, i, (t[0] + t[3]) / 2, (t[1] + t[4]) / 2, (t[2] + t[5]) / 2, t[3] - t[0], t[4] - t[1], t[5] - t[2]); tm.setColorAt(i, C.set(t[6])); }); group.add(tm);

  // rooftop units are solid, and posts are remembered: both can hold a tied-up Magpie
  for (const [x, y, z, r, s] of acs) { const a = (r ? 0.68 : 1.02) * s, c = (r ? 1.02 : 0.68) * s; city.insert({ x0: x - a, x1: x + a, y0: y, y1: y + 1.32 * s, z0: z - c, z1: z + c, prop: 1 }); }
  casters.push(...buildCrowns(group, city, crowns)); buildRoofLife(group, city, crowns, q);
  city.posts = [];
  /* rooftop props */
  tanks.forEach((t, i) => { t.splice(3, 1, i * 1.7, (t[3] + 1) / 2, 0.5); });
  const ac = merge([{ g: box(2, 1.1, 1.3, 0, 0.75, 0), c: 0x9da09c }, { g: cyl(0.45, 0.45, 0.12, -0.45, 1.35, 0, 12), c: 0x2f3133 }, { g: cyl(0.45, 0.45, 0.12, 0.5, 1.35, 0, 12), c: 0x2f3133 }, { g: box(2.05, 0.2, 1.35, 0, 0.1, 0), c: 0x4b4d4d }, { g: box(0.35, 0.35, 2.6, 1.3, 0.35, 0.8), c: 0x83878a }]);
  const acm = inst(ac, std({ vertexColors: true, roughness: 0.6, metalness: 0.3 }, { vsHead: 'uniform vec3 uEye;uniform float uNR;\n', vs: 'if(distance(instanceMatrix[3].xyz,uEye)<uNR)transformed*=0.;' }), acs.length); acs.forEach((t, i) => put(acm, i, t[0], t[1], t[2], t[4], t[4], t[4], t[3])); group.add(acm);
  const ma = merge([{ g: cyl(0.06, 0.28, 1, 0, 0.5, 0, 6), c: 0xb9b5ad }, { g: box(1.6, 0.012, 0.08, 0, 0.6, 0), c: 0xb9b5ad }, { g: box(0.08, 0.012, 1.6, 0, 0.75, 0), c: 0xb9b5ad }, { g: cyl(0.3, 0.3, 0.018, 0, 1, 0, 8), c: 0xff3322, e: 1 }]);
  masts.push([city.spire.x, city.spire.y, city.spire.z, 34]);
  const mam = inst(ma, std({ vertexColors: true, roughness: 0.5, metalness: 0.4 }, { vsHead: GLOWV, vs: 'vG=glow;', fsHead: 'varying float vG;', emissive: 'totalEmissiveRadiance+=vColor.rgb*vG*(.4+9.*pow(.5+.5*sin(uTime*2.2),8.));' }), masts.length); masts.forEach((t, i) => put(mam, i, t[0], t[1], t[2], 1, t[3], 1)); group.add(mam);

  /* billboards: invented local brands */
  const ads = [['Morrow Tea', 'brewed slow', '#f3e3c0', '#8c2f1f'], ['LUMEN', 'bulbs since 1911', '#143a45', '#ffd98a'], ['Port Solace Ferries', 'every 20 minutes', '#e8efe9', '#1d5a66'], ['Goose & Daughters', 'fine umbrellas', '#d9502e', '#fff1d8'], ['The Evening Tide', 'read it first', '#efe8dc', '#23201d'], ['Okra Noodle Bar', 'open late', '#f0b13c', '#40210f']];
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 6 * 256; const x2 = cv.getContext('2d');
  ads.forEach(([a, b, bg, fg], i) => {
    const y = i * 256; x2.fillStyle = bg; x2.fillRect(0, y, 1024, 256); x2.fillStyle = fg; x2.beginPath(); x2.arc(i % 2 ? 890 : 130, y + 128, 84, 0, 7); x2.fill(); x2.fillStyle = bg; x2.beginPath(); x2.arc(i % 2 ? 915 : 105, y + 105, 60, 0, 7); x2.fill();
    x2.fillStyle = fg; x2.textAlign = 'center'; x2.font = `800 ${a.length > 14 ? 78 : 104}px "Barlow Condensed",sans-serif`; x2.fillText(a, i % 2 ? 420 : 610, y + 138); x2.font = '500 50px "Barlow Condensed",sans-serif'; x2.fillText(b, i % 2 ? 420 : 610, y + 205);
  });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const adM = std({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.0, side: THREE.DoubleSide, roughness: 0.7 }, { emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*(.08+uNight*1.1);' });
  // the billboards of the City of Tomorrow, painted the first time they are needed
  let old = null; const ads2 = [['ATOM TEA', 'glows in the cup', '#0f5f63', '#ffe2a8'], ['ROCKET FERRY', 'to the Moon, hourly', '#f0e2c4', '#d4492f'], ['Vita-Dome', 'live under glass', '#e0644a', '#fff2d8'], ['ROBO-MAID', 'she never asks why', '#efc25a', '#134a52'], ['The Tomorrow Times', 'the news is good', '#f3ead6', '#0f5f63'], ['SMILE', 'it is all finished now', '#173b46', '#7ff5ea']];
  const swapAds = on => { if (!on && !old) return; if (on && !old) { old = document.createElement('canvas'); old.width = 1024; old.height = 1536; old.getContext('2d').drawImage(cv, 0, 0); } if (!on) { x2.drawImage(old, 0, 0); } else ads2.forEach(([a, b, bg, fg], i) => { const y = i * 256, X = i % 2 ? 890 : 130; x2.save(); x2.beginPath(); x2.rect(0, y, 1024, 256); x2.clip(); x2.fillStyle = bg; x2.fillRect(0, y, 1024, 256); x2.strokeStyle = x2.fillStyle = fg; x2.globalAlpha = 0.16; for (let r = 0; r < 12; r++) { x2.beginPath(); x2.moveTo(X, y + 128); x2.arc(X, y + 128, 1100, r * 0.5236, r * 0.5236 + 0.26); x2.fill(); } x2.globalAlpha = 1; x2.lineWidth = 7; for (let r = 0; r < 3; r++) { x2.beginPath(); x2.ellipse(X, y + 128, 92, 32, r * 1.047, 0, 7); x2.stroke(); } x2.beginPath(); x2.arc(X, y + 128, 19, 0, 7); x2.fill(); x2.textAlign = 'center'; x2.font = `800 italic ${a.length > 14 ? 78 : 108}px "Barlow Condensed",sans-serif`; x2.fillText(a, i % 2 ? 420 : 610, y + 138); x2.font = '500 50px "Barlow Condensed",sans-serif'; x2.fillText(b, i % 2 ? 420 : 610, y + 205); x2.restore(); }); tex.needsUpdate = true; };
  signs.forEach(([x, y, z, , w, k]) => {
    const h = w * 0.27, g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, 1 - (k + 1 - uv.getY(i)) / 6);
    const back = g.clone().rotateY(Math.PI); for (const e of [g.translate(0, 0, 0.13), back.translate(0, 0, -0.13)]) { const m = new THREE.Mesh(e, adM); m.position.set(x, y + 2.2 + h / 2, z); m.castShadow = true; m.updateMatrix(); m.matrixAutoUpdate = false; group.add(m); }
  });

  /* street furniture and trees */
  const lamps = [], flat = [];
  for (const b of city.blocks) {
    const per = [];
    for (let x = Math.ceil((b.x0 + 3) / 22) * 22 - 11; x < b.x1 - 2; x += 22) if (x > b.x0 + 2) { per.push([x, b.z0 + 1, 0]); per.push([x, b.z1 - 1, Math.PI]); }
    for (let z = Math.ceil((b.z0 + 3) / 22) * 22 - 11; z < b.z1 - 2; z += 22) if (z > b.z0 + 2) { per.push([b.x0 + 1, z, Math.PI / 2]); per.push([b.x1 - 1, z, -Math.PI / 2]); }
    per.forEach(l => lamps.push(l));
    for (const [x, z, r] of per) { const k = 11 * (R() < 0.5 ? 1 : 0.62), a = r % Math.PI ? 0 : k, c = r % Math.PI ? k : 0; if (x + a < b.x1 - 3 && z + c < b.z1 - 3 && R() < 0.8) trees.push([x + a, G.curb, z + c, 0.75 + R() * 0.45]); else if (R() < 0.5) flat.push([x + a * 0.5, z + c * 0.5, r]); }
    if (b.type === 1) for (let k = 0; k < 95; k++) { const x = b.x0 + 4 + R() * (b.x1 - b.x0 - 8), z = b.z0 + 4 + R() * (b.z1 - b.z0 - 8); const p = Math.min(Math.abs(Math.sin(x * 0.055 + Math.sin(z * 0.04) * 1.4) * 18), Math.abs(Math.sin(z * 0.075 + Math.sin(x * 0.05)) * 13)); if (p > 3) trees.push([x, G.curb, z, 0.9 + R() * 0.9]); }
    if (b.type === 2) for (let k = 0; k < 26; k++) { const t = (k / 26) * Math.PI * 2; trees.push([(b.x0 + b.x1) / 2 + Math.cos(t) * 36, G.curb, (b.z0 + b.z1) / 2 + Math.sin(t) * 26, 0.8]); }
  }
  lamps.forEach(t => city.posts.push({ x: t[0], y: G.curb, z: t[1] })); trees.forEach(t => city.posts.push({ x: t[0], y: t[1], z: t[2] }));
  // traffic lights on the far corner of every crossing, a hydrant and a letterbox on most blocks
  for (let i = 0; i <= G.cols; i++) for (let j = 0; j <= G.rows; j++) { const x = roadX(i), z = roadZ(j), a = G.ax + 0.9, c = G.sz + 0.9; for (const [px, pz, ry, ax] of [[x + a, z - c, 0, 1], [x - a, z + c, Math.PI, 1], [x + a, z + c, -Math.PI / 2, 0], [x - a, z - c, Math.PI / 2, 0]]) if (Math.abs(px) < EXT.x - 2 && Math.abs(pz) < EXT.z - 2) { lights.push([px, G.curb, pz, ry, 1, ax ? 0.75 : 0.25]); city.posts.push({ x: px, y: G.curb, z: pz }); } }
  city.blocks.forEach((b, i) => { if (h2(i) < 0.8) hydr.push([b.x0 + 8 + h2(i + 0.3) * 30, G.curb, b.z1 - 0.8, 0, 1, h2(i + 0.6)]); if (h2(i + 9) < 0.7) hydr.push([b.x1 - 9 - h2(i + 0.7) * 30, G.curb, b.z0 + 0.8, Math.PI, 1, h2(i + 0.8)]); });
  const loose = { tank: tanks, duct: ducts, dish: dishes, lamp: lamps.map(t => [t[0], G.curb, t[1], t[2], 1, 0.03]), bench: flat.map(t => [t[0], G.curb, t[1], t[2], 1, 0.03]), hydrant: hydr, signal: lights };
  for (const [k, l] of Object.entries(loose)) group.add(statics(k, l));
  for (const [k, l] of Object.entries({ ...loose, hvac: acs.map(t => [t[0], t[1], t[2], t[3], t[4], 0.5]) })) for (const p of l) props.push([k, p[0], p[1], p[2], p[3], p[4], p[5], 1]);
  for (const p of stairs) props.push(['escape', p[0], p[1], p[2], p[3], 1, 0.5, 0]);
  // the Halyard Spire wears finned buttresses on every setback
  const fins = [], sp = city.spire; for (const [r, y] of [[22, 60], [18.5, 150], [15, 230], [11, 296], [7, 338]]) for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const ry = Math.atan2(a, c) - Math.atan2(-1, 1), k = r > 12 ? 1.25 : 0.8, ox = -1.5 * k, oz = 1.5 * k; fins.push([sp.x + a * (r + 0.3) - (Math.cos(ry) * ox + Math.sin(ry) * oz), y - 8 * k, sp.z + c * (r + 0.3) - (-Math.sin(ry) * ox + Math.cos(ry) * oz), ry, k, 0.5]); }
  group.add(statics('spirefin', fins, 'near'));

  // trees: a forked trunk, a dark heart, and a crown of leaf sprays that are cut to shape as they are drawn
  const tr = rng(9), limb = (a, b, r0, r1) => { const d = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(r1, r0, d.length(), 6, 1, true); g.translate(0, d.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return g.translate(a.x, a.y, a.z); };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), parts = [{ g: limb(V3(0, 0, 0), V3(0.05, 2.5, 0), 0.19, 0.12), c: 0x54422f }], puffs = [[0, 5, 0, 1.25]];
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + tr() * 0.6, r = 0.85 + tr() * 0.45, y = 3.5 + tr() * 1.3; puffs.push([Math.cos(a) * r, y, Math.sin(a) * r, 0.8 + tr() * 0.35]); if (i % 2 === 0) parts.push({ g: limb(V3(0.05, 2.35, 0), V3(Math.cos(a) * r * 0.8, y, Math.sin(a) * r * 0.8), 0.09, 0.035), c: 0x54422f }); }
  for (const [x, y, z, r] of puffs) parts.push({ g: new THREE.IcosahedronGeometry(r * 0.6, 0).translate(x, y, z), c: 0x3d5226 });
  const solidN = merge(parts), nS = solidN.attributes.position.count, cards = q.leaf > 1 ? 420 : 150, nT = nS + cards * 6, tg = new THREE.BufferGeometry();
  const tP = new Float32Array(nT * 3), tN = new Float32Array(nT * 3), tC = new Float32Array(nT * 3), tL = new Float32Array(nT * 3); tP.set(solidN.attributes.position.array); tN.set(solidN.attributes.normal.array); tC.set(solidN.attributes.color.array);
  for (let i = 0, o = nS, e1 = V3(0, 0, 0), e2 = V3(0, 0, 0), sz = q.leaf > 1 ? 0.42 : 0.62, lc = new THREE.Color(); i < cards; i++) {
    const p = puffs[i % puffs.length], u = tr() * 2 - 1, a = tr() * 6.28, s = Math.sqrt(1 - u * u), n = V3(s * Math.cos(a), u * 0.9, s * Math.sin(a)), c = V3(p[0], p[1], p[2]).addScaledVector(n, p[3] * (0.72 + tr() * 0.3)), k = sz * (0.8 + tr() * 0.5);
    e1.set(tr() - 0.5, tr() - 0.5, tr() - 0.5).cross(n).normalize(); e2.crossVectors(n, e1).addScaledVector(n, (tr() - 0.5) * 1.3).normalize(); const out = V3(c.x, (c.y - 4) * 0.9 + 0.35, c.z).normalize().addScaledVector(n, 0.8).normalize(); lc.set([0x5f7a34, 0x6f8a3a, 0x4f6b30, 0x7d8c3c][i % 4]).multiplyScalar(0.72 + 0.4 * Math.min(1, Math.max(0, (c.y - 3) / 2.8)));
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { tP.set([c.x + (e1.x * x + e2.x * y) * k, c.y + (e1.y * x + e2.y * y) * k, c.z + (e1.z * x + e2.z * y) * k], o * 3); tN.set([out.x, out.y, out.z], o * 3); tC.set([lc.r, lc.g, lc.b], o * 3); tL.set([x, y, 1 + i % 7], o * 3); o++; }
  }
  tg.setAttribute('position', new THREE.BufferAttribute(tP, 3)); tg.setAttribute('normal', new THREE.BufferAttribute(tN, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tC, 3)); tg.setAttribute('aL', new THREE.BufferAttribute(tL, 3));
  const wind = 'vL=aL;float sw=smoothstep(2.4,5.5,position.y);vec3 ip=instanceMatrix[3].xyz;transformed.x+=sw*.12*sin(uTime*1.7+ip.x*.3+position.y)+step(.5,aL.z)*.025*sin(uTime*5.+position.x*9.+aL.z);transformed.z+=sw*.1*sin(uTime*1.3+ip.z*.3+position.x);';
  const LEAF = `varying vec3 vL;float gLf;float spray(vec3 L,float w){gLf=.5;if(L.z<.5)return 1.;float b=-1.;for(int i=0;i<2;i++){float fi=float(i),a=L.z*1.7+fi*1.1;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*L.xy*2.7+fi*.5+L.z*3.,c=floor(q);float h=fract(sin(dot(c,vec2(12.9,78.2))+L.z)*4375.5);vec2 m=c+.5-fi*.5-L.z*3.;if(length(m)>2.55)continue;vec2 p=q-c-.5;float t=h*6.28;p=mat2(cos(t),sin(t),-sin(t),cos(t))*p;float e=1.-p.x*p.x*4.2,d=e*(.23+w*.5)*(1.-.35*p.x)-abs(p.y);if(d>0.){gLf=h;b=max(b,d);}}return b;}
`;
  const tmat = std({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }, { vsHead: 'attribute vec3 aL;varying vec3 vL;\n', vs: wind, fsHead: LEAF, normal: 'if(vL.z>.5)normal=normalize(vNormal);', color: 'if(spray(vL,smoothstep(50.,160.,distance(wPos,wCam))*.8)<0.)discard;float lf=step(diffuseColor.r,diffuseColor.g);float sp=vn(wPos.xz*5.+wPos.y*6.);diffuseColor.rgb*=mix(1.,.72+.55*sp,lf);if(vL.z>.5)diffuseColor.rgb*=.72+.5*gLf;diffuseColor.rgb=mix(diffuseColor.rgb,(vn(wPos.xz*.02)>.5?vec3(.08,.42,.4):vec3(.62,.2,.22))*(.45+.7*sp),lf*retro(wPos));', emissive: 'totalEmissiveRadiance+=diffuseColor.rgb*uNight*(vec3(.75,.5,.26)*(.55-.45*wNrm.y)*exp(-max(0.,wPos.y-3.)*.12)+vec3(.05,.08,.12));totalEmissiveRadiance+=diffuseColor.rgb*lf*pow(max(0.,dot(normalize(wPos-wCam),uSunDir)),4.)*farShadow(wPos)*1.4*(1.-uNight*.7);' });
  const tmm = inst(tg, tmat, trees.length), dm = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), { vsHead: 'attribute vec3 aL;varying vec3 vL;\n', vs: wind, fsHead: LEAF }), ob = dm.onBeforeCompile;
  dm.onBeforeCompile = sh => { ob(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', 'if(spray(vL,.3)<0.)discard;'); }; dm.customProgramCacheKey = () => 'leafdepth'; tmm.customDepthMaterial = dm;
  trees.forEach((t, i) => { put(tmm, i, t[0], t[1], t[2], t[3], t[3], t[3], i * 2.4); tmm.setColorAt(i, C.setHSL(0.13 + R() * 0.12, 0.25, 0.72 + R() * 0.2)); }); group.add(tmm);

  /* harbour */
  const wat = std({ color: 0x1d3f49, roughness: 0.12, metalness: 0.1 }, { rt: 'step(wd,900.)',
    color: 'float wd=length(wPos-wCam);', normal: `{vec2 w=wPos.xz;float t=uTime,k=1./(1.+wd*.0035);vec2 g=vec2(0);for(int i=0;i<5;i++){float fi=float(i);vec2 d=vec2(cos(fi*2.4+.6),sin(fi*2.4+.6));float fr=.09*pow(1.9,fi);g+=d*cos(dot(w,d)*fr+t*(.9+fi*.35)+vn(w*fr*.4)*4.)*.11;}g+=(vec2(vn(w*1.1+t),vn(w*1.1-t+7.))-.5)*.35*k;normal=normalize((viewMatrix*vec4(normalize(vec3(-g.x*k,1.,-g.y*k)),0.)).xyz);}`,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(5200, 5200).rotateX(-Math.PI / 2), wat); water.position.y = -2.4; group.add(water); water.renderOrder = 3;
  // two long bridges out to the mainland
  const br = [];
  for (const [ax, z] of [[1, roadZ(7)], [-1, roadZ(5)]]) {
    const x0 = EXT.x + 22, L = 560; br.push([ax * (x0 + L / 2), 0, z, L, 1.4, 17, 0x7d7468]);
    for (const k of [0.27, 0.73]) for (const s of [-1, 1]) br.push([ax * (x0 + L * k), 30, z + s * 9.5, 5, 74, 3, 0x9c6b50]);
    for (const k of [0.27, 0.73]) br.push([ax * (x0 + L * k), 62, z, 5, 5, 19, 0x9c6b50]);
    for (let i = 0; i <= 56; i++) { const u = i / 56, d = Math.min(Math.abs(u - 0.27), Math.abs(u - 0.73)) / 0.23, h = 62 - 58 * (1 - (1 - Math.min(1, d)) ** 2); for (const s of [-1, 1]) { br.push([ax * (x0 + L * u), h / 2, z + s * 8.6, 0.25, h, 0.25, 0x5d4a40]); br.push([ax * (x0 + L * u), h, z + s * 8.6, 10.2, 0.7, 0.6, 0x9c6b50]); } }
  }
  const bmH = inst(new THREE.BoxGeometry(1, 1, 1), std({ color: 0xffffff, roughness: 0.8 }), br.length); br.forEach((t, i) => { put(bmH, i, t[0], t[1], t[2], t[3], t[4], t[5]); bmH.setColorAt(i, C.set(t[6])); }); group.add(bmH);

  /* steam from the streets */
  const N = q.steam, sg = new THREE.InstancedBufferGeometry(); const pq = new THREE.PlaneGeometry(1, 1); sg.index = pq.index; sg.setAttribute('position', pq.attributes.position); sg.setAttribute('uv', pq.attributes.uv);
  const so = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const v = (i / 14) | 0, r = rng(v + 5); so.set([roadX((r() * 12 | 0)) + (r() - 0.5) * 8, 0, roadZ((r() * 14 | 0)) + (r() - 0.5) * 60, (i % 14) / 14], i * 4); }
  sg.setAttribute('iO', new THREE.InstancedBufferAttribute(so, 4)); sg.instanceCount = N;
  const steam = new THREE.Mesh(sg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 iO;uniform float uTime;varying vec2 v;varying float a;void main(){v=uv-.5;float t=fract(uTime*.11+iO.w);a=sin(t*3.14)*.16;vec3 p=iO.xyz+vec3(t*t*4.+sin(t*9.+iO.x)*.5,t*8.,sin(t*7.+iO.z)*.5);vec4 m=viewMatrix*vec4(p,1.);m.xy+=position.xy*(1.2+t*5.);gl_Position=projectionMatrix*m;}',
    fragmentShader: 'uniform vec3 uFogSun;uniform vec3 uFogCol;varying vec2 v;varying float a;void main(){float d=smoothstep(.5,.05,length(v));gl_FragColor=vec4(mix(uFogCol,uFogSun,.5)*1.1,d*a);}',
  })); steam.frustumCulled = false; steam.renderOrder = 5; group.add(steam);

  // split big instanced sets into sectors so the ones out of view cost nothing
  for (const m of [...group.children]) if (m.isInstancedMesh && m.count > 200) {
    const parts = sectors(m, m === tmm ? 160 : 330); group.remove(m); parts.forEach(p => group.add(p)); if (casters.includes(m)) casters.splice(casters.indexOf(m), 1, ...parts);
  }
  return { group, casters, solids: group.children.filter(m => m.userData.solid), ads: swapAds };
}
