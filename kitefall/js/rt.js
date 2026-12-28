// A small ray tracer that runs in the shaders. The whole city is packed into textures (every building, sorted into a grid);
// rays walk the grid, test the boxes they pass, then cars and Kite, and shade what they hit.
import * as THREE from '../vendor/three.module.min.js';
import { EXT } from './citydata.js';
export const RT = { on: 0 };
const CS = 22, OX = -EXT.x - 30, OZ = -EXT.z - 30, NX = Math.ceil((EXT.x * 2 + 60) / CS), NZ = Math.ceil((EXT.z * 2 + 60) / CS), NC = 24, NB = 13;
const v4 = n => Array.from({ length: n }, () => new THREE.Vector4());
export const RU = { uB: { value: null }, uGr: { value: null }, uLs: { value: null }, uSkyC: { value: null }, uCarA: { value: v4(NC) }, uCarB: { value: v4(NC) }, uCarN: { value: 0 }, uC0: { value: v4(NB) }, uC1: { value: v4(NB) }, uSuit: { value: new THREE.Color(0.1, 0.12, 0.14) }, uSuit2: { value: new THREE.Color(0.7, 0.4, 0.1) }, uEnvI: { value: 1.5 }, uSunL: { value: new THREE.Color() } };

export function packCity(city) {
  const B = city.boxes, w = 256 * 3, h = Math.ceil(B.length / 256), D = new Float32Array(w * h * 4), c = new THREE.Color(), cells = Array.from({ length: NX * NZ }, () => []);
  B.forEach((b, i) => {
    c.set(b.col); D.set([b.x0, b.y0, b.z0, b.style, b.x1, b.y1, b.z1, b.seed % 97, c.r, c.g, c.b, b.fh + Math.round(b.ww * 10) * 10], (((i / 256) | 0) * w + (i % 256) * 3) * 4);
    for (let a = Math.floor((b.x0 - OX) / CS); a <= Math.floor((b.x1 - OX) / CS); a++) for (let e = Math.floor((b.z0 - OZ) / CS); e <= Math.floor((b.z1 - OZ) / CS); e++) cells[a + e * NX]?.push(i);
  });
  const G = new Float32Array(NX * NZ * 4), L = []; cells.forEach((l, i) => { l.sort((a, b) => B[b].y1 - B[a].y1); G.set([L.length, l.length, l.length ? B[l[0]].y1 : 0, 0], i * 4); L.push(...l); });
  const lh = Math.ceil(L.length / 512), LD = new Float32Array(512 * lh); LD.set(L);
  const tex = (d, a, b, f) => { const t = new THREE.DataTexture(d, a, b, f, THREE.FloatType); t.needsUpdate = true; return t; };
  RU.uB.value = tex(D, w, h, THREE.RGBAFormat); RU.uGr.value = tex(G, NX, NZ, THREE.RGBAFormat); RU.uLs.value = tex(LD, 512, lh, THREE.RedFormat);
}
export const CARPAINT = /* glsl */`
vec3 carPaint(float id,float liv,float ty){
  if(liv>1.5)return vec3(.78,.79,.8);if(liv>.5)return vec3(.05,.3,.29);if(ty>4.5)return vec3(.05,.24,.26);
  float a=h11(id),b=h11(id+5.);if(ty>3.5)return b<.4?vec3(.6,.58,.52):b<.7?vec3(.05,.1,.2):vec3(.4,.06,.035);if(ty>2.5&&b<.6)return vec3(.66,.66,.63);
  return a<.17?vec3(.5,.51,.52):a<.34?vec3(.018,.02,.022):a<.5?vec3(.58,.57,.54):a<.62?vec3(.1,.105,.11):a<.74?vec3(.36,.02,.015):a<.85?vec3(.02,.07,.19):a<.93?vec3(.05,.12,.08):vec3(.55,.3,.05);}
`;
export const GLSL = /* glsl */`
#define NC ${NC}
#define NB ${NB}
uniform vec3 uZen,uHor;uniform highp sampler2D uB,uGr,uLs;uniform samplerCube uSkyC;uniform vec4 uCarA[NC],uCarB[NC],uC0[NB],uC1[NB];uniform int uCarN;uniform vec3 uSuit,uSuit2,uSunL;uniform float uEnvI;
const vec2 RO=vec2(${OX}.,${OZ}.);const ivec2 RN=ivec2(${NX},${NZ});
vec4 rbox(int i,int k){return texelFetch(uB,ivec2((i&255)*3+k,i>>8),0);}
// slab test, entry distance and face
bool rslab(vec3 o,vec3 iv,vec3 lo,vec3 hi,float mx,out float t,out vec3 n){vec3 a=(lo-o)*iv,b=(hi-o)*iv,m=min(a,b),M=max(a,b);t=max(m.x,max(m.y,m.z));float e=min(M.x,min(M.y,M.z));n=vec3(0);if(t>e||t<0.||t>mx)return false;n=t==m.x?vec3(-sign(iv.x),0,0):t==m.y?vec3(0,-sign(iv.y),0):vec3(0,0,-sign(iv.z));return true;}
// buildings: returns the box index, or -1
int rcity(vec3 o,vec3 d,inout float T,inout vec3 N){
  vec3 iv=1./(abs(d)+1e-6)*mix(vec3(-1),vec3(1),step(0.,d));vec2 g0=RO,g1=RO+vec2(RN)*${CS}.;vec2 a=(g0-o.xz)*iv.xz,b=(g1-o.xz)*iv.xz;vec2 mn=min(a,b),mx=max(a,b);
  float t=max(0.,max(mn.x,mn.y)),te=min(mx.x,mx.y);int id=-1;if(te<t)return id;
  ivec2 c=clamp(ivec2(floor((o.xz+d.xz*(t+.001)-RO)/${CS}.)),ivec2(0),RN-1),st=ivec2(d.x>=0.?1:-1,d.z>=0.?1:-1);
  vec2 dl=abs(${CS}.*iv.xz),tn=((vec2(c)+step(0.,d.xz))*${CS}.+RO-o.xz)*iv.xz;
  for(int i=0;i<RTSTEPS;i++){
    float e=min(tn.x,tn.y);vec4 q=texelFetch(uGr,c,0);
    float lo=min(o.y+d.y*t,o.y+d.y*min(e,T))-.01;if(q.y>.5&&lo<q.z){int s=int(q.x),k=int(q.y);
      for(int j=0;j<k;j++){int b=int(texelFetch(uLs,ivec2((s+j)&511,(s+j)>>9),0).r);vec3 hi=rbox(b,1).xyz;if(hi.y<lo)break;float h;vec3 n;if(rslab(o,iv,rbox(b,0).xyz,hi,T,h,n)){T=h;N=n;id=b;}}}
    if(T<=e||e>T)break;t=e;if(d.y>0.&&o.y+d.y*t>372.)break;
    if(tn.x<tn.y){tn.x+=dl.x;c.x+=st.x;}else{tn.y+=dl.y;c.y+=st.y;}
    if(c.x<0||c.y<0||c.x>=RN.x||c.y>=RN.y)break;}
  return id;}
const vec4 CD[6]=vec4[6](vec4(.92,2.34,.92,1.46),vec4(.97,2.33,1.07,1.76),vec4(.94,2.22,.84,1.27),vec4(1.,2.6,2.28,2.28),vec4(1.12,3.6,3.05,3.05),vec4(1.27,5.8,3.05,3.05));
int rcars(vec3 o,vec3 d,inout float T,inout vec3 N,out float part){
  int id=-1;part=0.;float a=(3.3-o.y)/d.y;if(o.y>3.3&&(d.y>=0.||a>T))return id;
  for(int i=0;i<uCarN;i++){vec4 p=uCarA[i];vec2 q=p.xy-o.xz;float s=dot(q,d.xz);if(s<-6.||dot(q,q)-s*s/max(dot(d.xz,d.xz),1e-4)>40.)continue;
    vec4 D=CD[int(uCarB[i].x)];vec3 lo=vec3(dot(-q,vec2(p.w,-p.z)),o.y,dot(-q,p.zw)),ld=vec3(dot(d.xz,vec2(p.w,-p.z)),d.y,dot(d.xz,p.zw));vec3 iv=1./(abs(ld)+1e-6)*mix(vec3(-1),vec3(1),step(0.,ld));float h;vec3 n;
    for(int k=0;k<2;k++){if(k==1&&D.w<=D.z)break;vec3 A=k==0?vec3(-D.x,.2,-D.y):vec3(-D.x*.76,D.z,-D.y*.52),B=k==0?vec3(D.x,D.z,D.y):vec3(D.x*.76,D.w,D.y*.26);
      if(rslab(lo,iv,A,B,T,h,n)){T=h;id=i;vec3 lp=lo+ld*h;part=k==1?1.:abs(n.z)>.5?(n.z>0.?2.:3.):(lp.y<.4||(lp.y<.66&&abs(abs(lp.z)-D.y*.6)<.36))?4.:(D.w<=D.z&&lp.y>1.25&&lp.y<2.1&&abs(n.x)>.5&&(D.y>5.||lp.z>.5))?1.:0.;N=vec3(p.w*n.x+p.z*n.z,n.y,-p.z*n.x+p.w*n.z);}}}
  return id;}
float rcap(vec3 ro,vec3 rd,vec3 pa,vec3 pb,float r){vec3 ba=pb-pa,oa=ro-pa;float baba=dot(ba,ba),bard=dot(ba,rd),baoa=dot(ba,oa),rdoa=dot(rd,oa),oaoa=dot(oa,oa);float a=max(baba-bard*bard,1e-7),b=baba*rdoa-baoa*bard,c=baba*oaoa-baoa*baoa-r*r*baba,h=b*b-a*c;
  if(h>=0.){float t=(-b-sqrt(h))/a,y=baoa+t*bard;if(y>0.&&y<baba)return t;vec3 oc=y<=0.?oa:ro-pb;b=dot(rd,oc);c=dot(oc,oc)-r*r;h=b*b-c;if(h>0.)return -b-sqrt(h);}return -1.;}
int rkite(vec3 o,vec3 d,inout float T,inout vec3 N){int id=-1;vec3 q=uC0[0].xyz-o;float s=dot(q,d);if(dot(q,q)<1.7||s<0.||dot(q,q)-s*s>2.2)return id;
  for(int i=0;i<NB;i++){float t=rcap(o,d,uC0[i].xyz,uC1[i].xyz,uC0[i].w);if(t>.02&&t<T){T=t;id=i;vec3 p=o+d*t,a=uC1[i].xyz-uC0[i].xyz;N=normalize(p-uC0[i].xyz-a*clamp(dot(p-uC0[i].xyz,a)/max(dot(a,a),1e-8),0.,1.)+vec3(0,1e-6,0));}}return id;}
vec3 rsky(vec3 d){d.y=max(d.y,.004);return min(textureCube(uSkyC,d).rgb,vec3(14.));}
vec3 ramb(vec3 n){vec3 c=mix(uFogCol*.45,mix(uHor,uZen,.45),n.y*.5+.5);return mix(vec3(dot(c,vec3(.3,.55,.15)))*vec3(1.06,1.,.93),c,.5)*uEnvI*1.05;}
vec3 rlight(vec3 p,vec3 n){return ramb(n)*mix(.5,1.,smoothstep(0.,34.,p.y))+uSunL*max(0.,dot(n,uSunDir))*farShadow(p+n*.3);}
float rbar(float x,float a,float b,float w){return smoothstep(a-w,a+w,x)*smoothstep(b+w,b-w,x);}
// what a facade looks like from afar: same windows, same lights as the real one. gl = how much of it is glass
vec3 rwall(vec3 p,vec3 n,int id,float t,out float gl){
  vec4 A=rbox(id,0),B=rbox(id,1),C=rbox(id,2);gl=0.;C.rgb=mix(C.rgb,rWall(C.rgb),retro(p));vec3 L=rlight(p,n);if(n.y>.5)return mix(vec3(.2,.19,.185),vec3(.34,.32,.3),h11(B.w))*L;
  float st=A.w,ww=floor(C.w/10.)*.1,fh=C.w-ww*100.;bool sx=abs(n.x)>.5;float W=sx?B.z-A.z:B.x-A.x,X=sx?p.z-A.z:p.x-A.x,nW=max(1.,floor(W/ww)),cw=W/nW;vec2 uv=vec2(X/cw,p.y/fh),i=floor(uv),f=uv-i;vec2 aa=vec2(t*.0016)/vec2(cw,fh)+.01;
  vec4 w=st<.5?vec4(.27,.73,.2,.74):st<1.5?vec4(.24,.76,.12,.86):st<2.5?vec4(.035,.965,.03,.8):st<3.5?vec4(.1,.9,.26,.82):vec4(.2,.8,.1,.9);
  float win=mix(rbar(f.x,w.x,w.y,aa.x)*rbar(f.y,w.z,w.w,aa.y),(w.y-w.x)*(w.w-w.z),smoothstep(.2,.6,max(aa.x,aa.y)))*step(.6,B.y-p.y);
  vec3 c=C.rgb*(st>1.5&&st<2.5?.4:.95);if(st<2.)c*=mix(1.,1.16,rbar(f.y,-.08,.05,aa.y));vec3 em=vec3(0);
  float a=h21(i+B.w),lit=step(1.-mix(.16,.62,uNight),a);vec3 rm=(lit*mix(vec3(1.,.72,.42),vec3(.85,.92,1.),step(.72,h21(i*1.7+B.w+9.)))*.42+.02)*mix(.3,1.15,uNight);
  if(p.y<fh&&A.y<.5){float m=max(1.,floor(W/7.)),s=X/(W/m);win=rbar(fract(s),.06,.94,.01)*rbar(p.y,.45,2.75,.05);rm=vec3(.95,.66,.36)*mix(.5,1.2,uNight);vec3 sc=.5+.5*cos(6.283*(h21(vec2(floor(s),B.w))+vec3(0,.33,.62)));c=mix(vec3(.3,.28,.25),mix(sc,vec3(.75,.68,.55),.45)*.8,rbar(p.y,2.8,3.35,.05));em+=c*uNight*.5*step(2.8,p.y);}
  c*=mix(.62,1.,smoothstep(0.,26.,p.y));em+=vec3(1.,.62,.3)*uNight*.48*exp(-p.y*.16)*c;gl=win*(st>1.5&&st<2.5?1.:.55);
  return mix(c*L,(st>1.5&&st<2.5?C.rgb*.12:vec3(.02))*L+rm,win)+em;}
vec3 rground(vec3 p){vec2 pt=vec2(110.,82.),r=(fract(p.xz/pt+.5)-.5)*pt,q=abs(r);bool road=q.x<13.||q.y<10.;vec3 a=road?vec3(.085,.087,.092):vec3(.27,.26,.25);
  if(road){if(q.x<13.&&q.y>14.6)a=mix(a,vec3(.6,.42,.12),smoothstep(.16,.08,abs(q.x-.18)));bool z=q.x<13.&&q.y>10.8&&q.y<13.8;if(z)a=mix(a,vec3(.6),step(.45,fract(p.x/1.25))*step(q.x,12.));}
  vec2 lp=vec2(q.x<13.?q.x-13.:(fract(p.x/22.)-.5)*22.,q.x<13.?(fract(p.z/22.)-.5)*22.:q.y-10.);return a*(rlight(p,vec3(0,1,0))+vec3(1.,.66,.34)*uNight*exp(-dot(lp,lp)*.022)*5.5);}
${CARPAINT}
// follow one ray and return the light coming back along it. dist = how far it went
vec3 rtrace(vec3 o,vec3 d,float mx,bool fine,out float dist,out vec3 P,out vec3 N,out float gl){
  float T=mx,part;N=vec3(0,1,0);gl=0.;int b=rcity(o,d,T,N),c=-1,k=-1;if(fine||T>1.){c=rcars(o,d,T,N,part);if(fine)k=rkite(o,d,T,N);}
  float gt=d.y<0.?(.01-o.y)/d.y:1e9;P=o+d*gt;bool land=abs(P.x)<${EXT.x + 22}.&&abs(P.z)<${EXT.z + 22}.;if(gt>0.&&gt<T&&land){dist=gt;N=vec3(0,1,0);return haze(rground(P),P,o);}
  dist=T;P=o+d*T;vec3 col;
  if(k>=0)col=(k==0||k>9?uSuit2:uSuit)*rlight(P,N);
  else if(c>=0){vec4 q=uCarB[c];vec3 L=rlight(P,N);col=part>3.5?vec3(.025)*L:part>.5&&part<1.5?vec3(.02)*L+rsky(reflect(d,N))*.12:mix(carPaint(q.y,q.z,q.x),rPal(q.y*.37),retro(P))*L;if(part>1.5&&part<3.5&&P.y>.55&&P.y<.95){vec2 e=P.xz-uCarA[c].xy;float s=abs(dot(e,vec2(uCarA[c].w,-uCarA[c].z)));if(s>.42)col+=part<2.5?vec3(1.,.9,.7)*(.4+9.*uNight):vec3(1.,.06,.02)*(.25+4.*uNight);}gl=part<1.5?.3:0.;}
  else if(b>=0)col=rwall(P,N,b,T,gl);
  else{dist=1e4;return d.y<0.?mix(uFogCol,uFogSun,pow(max(dot(d,uSunDir),0.),6.))*.8:rsky(d);}
  return haze(col,P,o);}
// a mirror ray; in Max a hit on glass is followed once more
vec3 rmirror(vec3 p,vec3 v,vec3 n,vec3 ng){vec3 d=reflect(v,n);d=normalize(d+ng*max(0.,.02-dot(d,ng)));vec3 P,N;float t,gl;vec3 c=rtrace(p+ng*.06,d,900.,true,t,P,N,gl);
  #if RTL>1
  if(gl>.05&&t<400.){vec3 d2=reflect(d,N),P2,N2;float t2,g2;float f=pow(1.-max(0.,-dot(d,N)),4.);c+=rtrace(P+N*.06,d2,500.,false,t2,P2,N2,g2)*gl*mix(.16,.9,f);}
  #endif
  return c;}
`;
export function bakeSky(renderer, sky) { // the real sky, for rays that leave the city
  if (!RU.uSkyC.value) { bakeSky.rt = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); bakeSky.cam = new THREE.CubeCamera(0.1, 100, bakeSky.rt); bakeSky.sc = new THREE.Scene(); RU.uSkyC.value = bakeSky.rt.texture; }
  bakeSky.sc.add(sky); bakeSky.cam.update(renderer, bakeSky.sc);
}
const BONES = [['hips', 'chest', 0.16], ['chest', 'neck', 0.17], ['uaL', 'faL', 0.06], ['faL', 'haL', 0.05], ['uaR', 'faR', 0.06], ['faR', 'haR', 0.05], ['thL', 'shL', 0.085], ['shL', 'ftL', 0.06], ['thR', 'shR', 0.085], ['shR', 'ftR', 0.06], ['ftL', 'ftL', 0.06, 0.13], ['ftR', 'ftR', 0.06, 0.13], ['neck', 'head', 0.12, 0.14]];
const a = new THREE.Vector3(), b = new THREE.Vector3();
export function kiteCapsules(bones) { BONES.forEach(([p, q, r, up], i) => { bones[p].getWorldPosition(a); bones[q].getWorldPosition(b); if (up) b.y += i === 12 ? up : 0.02; if (i > 9 && i < 12) { b.x += 0.02; } RU.uC0.value[i].set(a.x, a.y, a.z, r); RU.uC1.value[i].set(b.x, b.y, b.z, 0); }); }
export const MAXCARS = NC;
