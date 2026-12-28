// People, sculpted in code: a distance field turned into a skinned mesh, painted in the shader.
import { clip, gait, length, BONES } from './moves.js';
import * as THREE from '../vendor/three.module.min.js';
import { std, patch, merge, box, cyl, U } from './gfx.js';

import { J, NAMES } from './bones.js';
import { BODIES } from './bodies.js';
export { J, NAMES };

/* ---------- sculpted bodies: made by tools/sculpt.mjs, unpacked here ---------- */
const GEO = {};
export const LOD = { cam: null, near: 11, force: -1 }; // the detailed body is used inside `near` metres
async function unpack(b) {
  const raw = Uint8Array.from(atob(b.z), c => c.charCodeAt(0)), d = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const n = b.n, P = new Float32Array(n * 3), N = new Int8Array(n * 4), M = new Uint8Array(n * 4), SI = new Uint8Array(n * 4), SW = new Uint8Array(n * 4), I = new Uint32Array(b.i); let o = 0;
  for (let a = 0; a < 3; a++) { let p = 0; for (let i = 0; i < n; i++) { p = (p + d[o + i] + (d[o + n + i] << 8)) & 65535; P[i * 3 + a] = p / 65535 * 2 + [-1, -0.05, -1][a]; } o += n * 2; }
  const st = (A, a) => { let p = 0; for (let i = 0; i < n; i++) A[i * 4 + a] = p = (p + d[o + i]) & 255; o += n; };
  for (let a = 0; a < 3; a++) st(N, a); for (const A of [M, SI, SW]) for (let a = 0; a < 4; a++) st(A, a);
  let p = 0; const m = b.i; for (let i = 0; i < m; i++) { const z = (d[o + i] | (d[o + m + i] << 8) | (d[o + 2 * m + i] << 16) | (d[o + 3 * m + i] << 24)) >>> 0; p += (z >>> 1) ^ -(z & 1); I[i] = p; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(M, 4));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2); return g;
}
export async function loadBodies(names = ['kite', 'thug', 'striker', 'gunner', 'bruiser', 'cit0', 'cit1', 'cit2', 'blank', 'tome', 'ines', 'lina', 'bento']) { await Promise.all(names.flatMap(k => [0, 1].map(async l => { if (BODIES[k + l]) { GEO[k + l] ||= await unpack(BODIES[k + l]); delete BODIES[k + l]; } }))); }

const PAINT = {
  vsHead: 'attribute vec4 aM;varying vec3 vB;varying vec3 vBN;varying vec4 vM;\n', vs: 'vB=position;vBN=normal;vM=aM;',
  fsHead: /* glsl */`varying vec3 vB;varying vec3 vBN;varying vec4 vM;uniform vec3 pal[16];uniform float kind,flash,wrap,seed,storm,scar;float sR,sM,sH,sA;vec3 sE;
  float ln(float d,float w){float a=fwidth(d);return smoothstep(w+a,max(0.,w-a),abs(d));}
  float st(float d,float along,float w){return ln(d,w)*smoothstep(.25,.4,abs(fract(along*170.)-.5));}      // a line of stitches
  float kd(vec2 e){return abs(e.x)*(e.y>0.?1.45:.78)+abs(e.y)*(e.y>0.?1.:.72);}                               // the kite emblem
  vec3 bump(vec3 n,float h,vec3 p){vec3 sx=dFdx(p),sy=dFdy(p);vec3 r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);d*=gl_FrontFacing?1.:-1.;vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}`,
};
// material ids come from tools/sculpt.mjs: 0 cloth 1 canvas 2 leather 3 rubber 4 hard shell 5 metal 6 skin 7 hair 8 eye 9 glass 10 rib knit 11 light
const paint = u => ({
  ...PAINT, uniforms: u,
  color: /* glsl */`{
    vec3 b=vB;float ax=abs(b.x);vec3 an=abs(vBN);vec2 q=an.z>an.x&&an.z>an.y?b.xy:an.x>an.y?b.zy:b.xz;float fw=length(fwidth(q));
    int C=int(vM.x+.5),T=int(vM.y+.5);float ao=clamp(vM.z/255.,0.,1.),cv=clamp(vM.w/255.,0.,1.);vec3 c=pal[C];sE=vec3(0);sM=0.;sH=0.;sR=.8;
    bool arm=ax>.19&&b.y>1.28;bool leg=b.y<.95;float fine=1.-smoothstep(.0007,.0022,fw),mid=1.-smoothstep(.002,.007,fw),wv=1.-smoothstep(.0003,.0009,fw);float n1=vn(q*22.+seed*7.),n2=vn(q*95.);float edge=smoothstep(.62,.95,cv),deep=smoothstep(.45,.1,cv);float seam=0.,sti=0.;
    float ang=arm?atan(b.y-1.434,b.z+.008):atan(b.x,b.z+.005);
    if(kind<.5){                                                                                     // ---- Kite
      if(C==0&&T==1){
        float yk=1.372+.028*cos(ax*16.);bool yoke=b.y>yk&&ax<.345;if(yoke)c=pal[1];if(!arm||ax<.24)seam=max(seam,ln(b.y-yk,.0016));sti=max(sti,st(b.y-yk+.007,ax,.0009));
        if(arm){seam=max(seam,ln(ax-.345,.0018));if(ax>.352&&ax<.366||ax>.374&&ax<.38)c=pal[3];if(ax>.56)c=mix(c,pal[2],step(.0,b.y-1.434));seam=max(seam,ln(b.y-1.434,.0011)*step(.345,ax));sti=max(sti,st(b.y-1.441,ax,.0008)*step(.385,ax));}
        else{float sd=ax-(.094+(b.y-1.13)*.13);if(sd>0.&&b.y<yk)c=pal[2]*1.1;seam=max(seam,ln(sd,.0016)*step(b.y,yk));sti=max(sti,st(sd+.007,b.y,.0009)*step(b.y,yk));
          if(b.z>0.){float t=ln(fract(b.y*230.)-.5,.24)*step(ax,.0035);c=mix(c,vec3(.32,.3,.27),step(ax,.0042));c*=1.-.6*t;if(ax<.0042){sR=.35;sM=.7;}sti=max(sti,st(ax-.0145,b.y,.0009));}}
        if(b.y>1.47)c=mix(pal[0],pal[2],step(.0,hypot2(b)-.0));
      }
      if(C==2&&T==0){float o=ax-.105;if(leg){float s=abs(b.z+.004-(b.y-.7)*.02);if(o>.02&&s<.024)c=pal[1];if(o>.02&&s>.027&&s<.031)c=pal[0];if(o<-.02||b.z<-.028)c*=.72;seam=max(seam,ln(o+.02,.0012)*step(0.,b.z));if(b.z>.0&&b.y>.545&&b.y<.8){float d=abs(fract((b.y+abs(o)*.6)*34.)-.5);sH+=.0009*smoothstep(.1,.3,d)*mid*smoothstep(.06,.03,abs(o));}}else c*=.85;}
      if(T==4&&b.y>1.56){                                                                              // helmet paint
        float s=ax;if(b.z<.09||b.y>1.74){if(s<.0195)c=pal[1];if(s>.0235&&s<.0275)c=pal[2];}float sw=b.y-1.632-b.z*.12+ax*.1;if(sw<.0)c=pal[2]*.9;if(abs(sw)<.0019)c=vec3(.012);if(sw>.004&&sw<.0085&&b.z<.05)c=pal[1];
        vec2 e=vec2(b.z+.075,b.y-1.725);if(ax>.05){float d=kd(e*1.35)-.03;if(d<0.)c=mix(pal[2],pal[1],step(d,-.005));}}
      if(T==4&&b.y>1.15&&b.y<1.5&&b.z<-.1&&ax<.12){vec2 e=vec2(b.x,b.y-1.315);float d=kd(e)-.088;if(d<0.&&b.z<-.14){float in_=step(d,-.008);c=mix(pal[2]*.6,pal[1],in_);float sp=max(ln(e.x,.0028),ln(e.y-.012,.0028));c=mix(c,pal[2]*.5,sp*in_);}if(b.y<1.225)c=mix(c,vec3(.02)+pal[1]*step(.5,fract((b.x+b.y)*28.)),step(b.y,1.2));}
      if(T==4&&b.y>.4&&b.y<.6){float d=kd(vec2(ax-.106,b.y-.507)*1.1)-.026;if(d<0.)c=pal[1];}
      if(T==2&&C==0){if(ax>.106&&b.y>.1&&abs(b.z+.012)<.008)c=pal[1];sti=max(sti,st(abs(b.z+.012)-.013,b.y,.0009)*step(.106,ax)*step(.1,b.y));}
      if(T==9){vec3 dv=normalize(wCam-wPos);float up=smoothstep(1.64,1.75,b.y);c=mix(pal[3]*.10,pal[3]*.34,up);sR=.04;sM=.85;float y=b.y-1.69+ax*ax*.6;float hz=ln(y,.0007)*step(.022,ax)*step(ax,.07)+ln(y-.012,.0006)*step(.03,ax)*step(ax,.045)+ln(y+.012,.0006)*step(.03,ax)*step(ax,.045);float dk=abs(kd(vec2(b.x,y)*1.)-.0085);hz+=ln(dk,.0008)*step(ax,.02);sE=pal[3]*(hz*(1.5+.4*sin(uTime*3.))+.05*up);}
      if(T==11){sE=pal[3]*(1.4+1.2*uNight+.5*sin(uTime*2.4));}
      if(C==12){float s=sin(ang*2.);c*=.9+.1*s;float bd=fract((b.y+cos(ang)*.012)*30.);if(bd<.16)c=mix(c,pal[1]*1.1+.1,.55);}
      if(C==6&&T==0){float k=an.y>.8?0.:1.;sti=max(sti,.6*mid*smoothstep(.3,.45,abs(fract((q.x+q.y)*140.)-.5)));}
    }else if(kind>5.5&&kind<6.5){                                                                      // ---- the Anormal Family: one sleeve and the other leg in their own colour
      if(C==0){if(arm&&b.x>0.&&ax>.235)c=pal[1];if(leg&&b.x<0.&&b.y<.8)c=pal[1];if(arm)seam=max(seam,ln(ax-.235,.0016));if(leg)seam=max(seam,ln(b.y-.8,.0016));if(!arm&&!leg){float s=b.y-1.27-b.x*.62;if(abs(s)<.034)c=pal[1];if(abs(abs(s)-.047)<.0045)c=vec3(.72,.68,.6);sti=max(sti,st(abs(s)-.04,b.x,.0009));seam=max(seam,ln(ax-.128,.0013));}sti=max(sti,st(ax-.245,b.y,.0009)*(arm?1.:0.));}
    }else if(kind<4.5){                                                                                // ---- the Magpies
      if(C==0&&T<=1&&kind<1.5){float oe=ax-.026-max(0.,b.y-1.22)*.2;if(b.z>.03&&oe<.0075&&b.y>1.08&&b.y<1.5){float t=step(.45,fract(b.y*150.));c=mix(vec3(.1,.1,.1),vec3(.62,.6,.55),t);sM=.8*t;sR=.4;}if(arm){float w=ax-.30-.055*abs(sin(ang*.5+.4));if(w>0.&&w<.115){float f=fract((ax-.03*abs(sin(ang*4.)))*26.);c=mix(c,pal[1],step(.22,f));}}else if(b.z<0.){float v=b.y-1.33-ax*.55;for(int i=0;i<3;i++){float d=v+float(i)*.036;if(abs(d)<.011&&ax<.135-float(i)*.03)c=pal[1];}}seam=max(seam,ln(ax-.205,.0015)*step(1.3,b.y));sti=max(sti,st(ax-.212,b.y+b.z,.0009)*step(1.3,b.y));}
      if(C==0&&kind>1.5&&kind<2.5){if(arm){if(ax>.3&&ax<.318||ax>.326&&ax<.336)c=pal[3];}else{float s=ax-(.06+(b.y-1.)*.12);if(b.z>0.&&s<0.)c=pal[2];seam=max(seam,ln(s,.0016)*step(0.,b.z));if(b.z<0.){float d=abs(ax-(1.4-b.y)*.5);if(d<.012&&b.y<1.4&&b.y>1.1)c=pal[3];}if(ax<.0035&&b.z>.05&&b.y<1.5){c=vec3(.4);sR=.35;sM=.8;}}}
      if(C==0&&kind>2.5&&kind<3.5){float g=fract(b.y*22.),h=fract((arm?ax:b.x)*22.);seam=max(seam,ln(ax-.2,.0014)*step(1.3,b.y));if(arm&&ax>.26&&ax<.3)c=pal[3];if(ax>.652)c*=.25;}
      if(C==0&&kind>3.5){float d=abs(b.y-1.3+ax*.7);if(b.z<0.){vec2 e=vec2(ax,b.y-1.26);float w=length(e*vec2(1.,1.25))-.095,f=step(.5,fract((e.y+ax*1.1)*24.));if(w<0.&&ax>.012&&e.y<.055)c=mix(c,pal[1],f);if(length(e-vec2(0.,.05))<.021)c=pal[1];}sti=max(sti,st(ax-.17,b.y,.001));}
      if(C==3&&T==0){float w=sin(b.x*60.+sin(b.y*50.)*1.4);float f=fract((b.y+ax*.55+.004*w)*26.);c=mix(pal[3],kind>2.5?pal[3]*.8:pal[9]*.9,step(.56,f));}
      if(C==3&&T==4){float s=b.y-1.62+(b.z-.1)*.42;if(s<0.&&b.z>.08)c=pal[9];if(b.z>.128)c=pal[9]*.8;}
      if(C==2){float o=ax-.108;seam=max(seam,ln(b.z+.002,.0013)*step(.02,abs(o)));sti=max(sti,st(b.z-.005,b.y,.0009)*step(.02,abs(o)));if(kind>1.5&&kind<2.5&&o>.02&&abs(b.z)<.012)c=pal[3];if(b.y>.82&&b.z>0.)sti=max(sti,st(b.y-.94+ax*.5,ax,.001));c*=.9+.22*n1*smoothstep(.62,.45,b.y);}
      if(C==4&&T==6&&kind>3.5&&ax>.2&&ax<.53&&b.y>1.3){float f=fract(ax*21.-abs(sin(ang*1.5))*.9),r=abs(sin(ang*1.5));float ink=step(.42,f)*step(.12,r)*step(r,.93);c=mix(c,vec3(.035,.05,.065),ink*.8*smoothstep(.2,.24,ax));}
      if(T==9){c=pal[10]*.25;sR=.05;sM=.8;sE=pal[10]*.06;}
    }
    // ---- what each stuff does to light
    if(T==0){sR=.88;sH+=sin(q.x*2800.)*sin(q.y*2800.)*.00012*wv;c*=.94+.12*n2;}
    else if(T==1){sR=.8;sH+=sin((q.x+q.y)*2700.)*.00012*wv;c*=.92+.14*n2+.06*n1;}
    else if(T==2){sR=.5+.18*n2;sH+=(vn(q*420.)+.5*vn(q*900.))*.00028*fine;c=mix(c,c*1.5+.03,edge*.55);c*=.85+.25*n1;}
    else if(T==3){sR=.7;sH+=vn(q*700.)*.00015*fine;c*=.9+.2*n1;}
    else if(T==4){sR=.27+.16*n1;float ch=smoothstep(.72,.9,vn(q*70.)+edge*.35-.12);c=mix(c,c*.55+vec3(.09,.085,.08),ch*edge*(kind<.5?.0:.8));c*=1.-.16*smoothstep(.55,.9,n1);}
    else if(T==5){sR=.32+.25*n2;sM=.85;c=mix(c,c*1.5+.08,edge*.7);c*=.8+.3*n1;}
    else if(T==6){
      sR=.6-.1*n2;sH+=vn(q*620.)*.00009*fine;vec3 red=c*vec3(1.16,.74,.68);
      if(b.y>1.54&&ax<.1){float fz=smoothstep(.03,.07,b.z);
        float chk=exp(-(pow((ax-.045)/.02,2.)+pow((b.y-1.655)/.018,2.)))+.9*exp(-(pow(ax/.013,2.)+pow((b.y-1.654)/.012,2.)));c=mix(c,red,.55*chk*fz);
        float ey=length(vec2((ax-.0318)*.85,(b.y-1.684)*1.25));c=mix(c,c*vec3(.66,.52,.5),smoothstep(.024,.013,ey)*fz*.45);
        float ly=b.y-1.6212;float lip=smoothstep(1.05,.85,length(vec2(ax/.0225,ly/(ly>0.?.0082-.0015*smoothstep(.006,.0,ax):.0098))))*step(.06,b.z);c=mix(c,red*vec3(.86,.72,.72),lip*.75);sR=mix(sR,.36,lip);
        float jw=smoothstep(1.655,1.625,b.y)*(1.-lip)*smoothstep(-.03,.02,b.z)*step(1.5,b.y);c=mix(c,c*vec3(.7,.71,.74),jw*(.35+.4*step(.55,vn(q*900.))*fine)*step(.3,fract(seed*3.7)));
        if(ax>.07)c=mix(c,red,.4);}
      if(ax>.7)c=mix(c,red,.35*edge+.18*smoothstep(.84,.88,ax));c*=.93+.12*n1;c=mix(c,c*vec3(.78,.55,.48),deep*.7);}
    else if(T==7){c=C==8?pal[14]:c;float s=vn(vec2(ang*46.+b.y*30.,b.y*26.+b.z*10.));sR=.5;c*=.55+.9*s;sH+=s*.0012*mid;}
    else if(T==8){vec2 e=vec2(ax-.0318+sign(b.x)*.0012*sin(uTime*.7+seed*9.),b.y-1.6836)/.0138;float r=length(e)*step(.0,b.z);float ir=.47;c=mix(vec3(.80,.76,.72),vec3(.55,.3,.26),smoothstep(.55,1.,length(e))*.6);
      if(r<ir){float rr=r/ir;c=pal[13]*(.55+.8*vn(vec2(atan(e.y,e.x)*7.,rr*3.)))*mix(1.25,.35,smoothstep(.72,1.,rr));if(rr<.38)c=vec3(.004);}c*=mix(1.,.35,smoothstep(.0,.36,e.y));sR=.06;float bl=fract(uTime*.23+seed*5.)*4.35;float lid=1.-2.6*smoothstep(.09,.0,abs(bl-.1));if(e.y>lid*.45){c=pal[4]*.72;sR=.5;}}
    else if(T==10){float N=b.y>1.6?92.:arm?70.:C==6&&b.y>1.4?90.:150.;float a=arm?ang:atan(b.x,b.z+.01);float r=sin(a*N);float k=1.-smoothstep(.25,1.4,fwidth(a*N));sH+=r*.0011*k;c*=.86+.16*r*k;sR=.9;if(kind>.5&&C==5&&kind<1.5){float s=fract(b.y*(arm?0.:1.)*42.+(arm?ax*42.:0.));if(b.y<1.4||arm)c=mix(c,pal[1],step(.72,s));}}
    // stitching, seams, folds, dirt, wrapping
    c*=1.-.5*clamp(seam,0.,1.);sH-=seam*.0009*mid;c=mix(c,c*1.35+.05,sti*.65*fine);sH+=sti*.0004*fine;
    if(T<=2||T==10)c*=mix(.72,1.13,smoothstep(.12,.88,cv));
    if(b.y<.4&&T!=6)c=mix(c,vec3(.2,.17,.14),.32*smoothstep(.3,.0,b.y)*(.4+.8*n1));
    sA=mix(.22,1.,smoothstep(0.,.9,ao));if(T==9||T==8)sA=mix(.6,1.,ao);c*=mix(.45,1.,sA);
    if(wrap>0.){float w=step(.62,sin(b.y*46.+b.x*13.+sin(b.z*30.)));if(b.y<wrap*1.7&&b.y>.3){c=mix(c,vec3(.95,.86,.66),w);sE+=vec3(.9,.6,.25)*w*.35;sR=mix(sR,.6,w);sM*=1.-w;sH+=w*.002*mid;}}
    if(kind>4.5&&kind<5.5){                                                                          // The Concept: plaster white, scratched through to something dark
      c=vec3(.86,.85,.82)*(.93+.08*n1);sR=.74;vec2 p0=vec2(b.x+b.z*.75,b.y+b.z*.22);float s=0.;for(int i=0;i<3;i++){float k=float(i),sz=3.2+k*3.1;vec2 p=p0*sz+k*7.3+seed*19.;vec2 id=floor(p),f=fract(p)-.5;float h=h21(id+k*3.),a=.5+(h21(id+9.)-.5)*1.5+(h>.8?1.6:0.);f=mat2(cos(a),-sin(a),sin(a),cos(a))*f;float n=h21(id+4.)>.55?3.:1.;float x=f.x+.018*sin(f.y*23.+h*40.)+.01*sin(f.y*71.);if(n>2.)x=abs(x)>.1?9.:mod(x+.033,.066)-.033;float w=.0105*(1.-smoothstep(.2,.44,abs(f.y)))*(.5+h),aa=max(.002,length(fwidth(p0))*sz*.7);if(h>.38/scar)s=max(s,smoothstep(w+aa,max(0.,w-aa),abs(x))*step(.001,w));}c=mix(c,vec3(.03,.028,.03),s*.93);sH-=s*.0016*mid;sR=mix(sR,.95,s);sM=0.;c*=mix(.5,1.,sA);if(scar>1.)sE+=vec3(3.)*s*(scar-1.);}
    if(storm>.01){float q0=floor(uTime*13.);float v=abs(vn(b.xy*9.+b.z*6.+q0*3.7)-.5)+abs(vn(b.zy*17.-q0*2.3)-.5)*.5;sE+=vec3(.2,1.,.68)*(smoothstep(.1,.0,v)*2.6+.05)*min(1.,storm);}
    diffuseColor.rgb=c;sE+=vec3(1.,.95,.85)*flash;}`.replace("if(b.y>1.47)c=mix(pal[0],pal[2],step(.0,hypot2(b)-.0));", 'if(b.y>1.478&&ax<.12)c=pal[1];'),
  rough: 'roughnessFactor=sR;', metal: 'metalnessFactor=sM;', normal: 'normal=bump(normal,sH,-vViewPosition);',
  emissive: `totalEmissiveRadiance+=sE;{float rim=pow(1.-max(dot(normalize(vViewPosition),normal),0.),4.);totalEmissiveRadiance+=rim*sA*(1.-sM)*(diffuseColor.rgb*.4+.015)*mix(uFogSun,uFogCol,uNight*.5)*.7;
    // after dark: street glow from below and a cool edge from the sky, so nobody is lost against the road
    float ed=pow(1.-max(dot(normalize(vViewPosition),normal),0.),2.6);totalEmissiveRadiance+=uNight*((diffuseColor.rgb*.8+.03)*(vec3(.42,.28,.16)*(.75-.35*wNrm.y)+vec3(.07,.1,.15))+ed*vec3(.12,.17,.27)*(.6+.4*wNrm.y));}`,
});

/* ---------- citizens: a baked walk cycle, so thousands can share one draw ---------- */
export function walkers(name, n) {
  const g0 = GEO[name + '1'], F = 24, wk = { cit0: 'walk', cit1: 'walkB', cit2: 'walkC' }[name], f = new Figure(new THREE.Scene(), { body: name, geo: g0, palette: [] }), m = f.lods[1], N = g0.attributes.position.count, W = 1024, H = Math.ceil(N / W) * F, P = new Float32Array(W * H * 4), Q = new Float32Array(W * H * 4), a = new THREE.Vector3(), b = new THREE.Vector3(), rows = Math.ceil(N / W);
  for (let k = 0; k < F; k++) {
    const p = clip(wk, k / F * length(wk)); f.cid = p.id; f.cw = 0;
    f.pose(p, 1, 1e3); f.g = 0.45; f.root.position.set(0, 0.98, 0); f.root.updateMatrixWorld(true); m.skeleton.update();
    for (let i = 0; i < N; i++) { const o = (k * rows * W + i) * 4; a.fromBufferAttribute(g0.attributes.position, i); b.fromBufferAttribute(g0.attributes.normal, i).multiplyScalar(0.02).add(a); m.applyBoneTransform(i, a); m.applyBoneTransform(i, b); a.applyMatrix4(m.matrixWorld); b.applyMatrix4(m.matrixWorld); b.sub(a).normalize(); P[o] = a.x; P[o + 1] = a.y; P[o + 2] = a.z; Q[o] = b.x; Q[o + 1] = b.y; Q[o + 2] = b.z; }
  }
  const tex = d => { const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; }, u = { tP: { value: tex(P) }, tN: { value: tex(Q) }, kind: { value: 10 }, flash: { value: 0 }, wrap: { value: 0 }, storm: { value: 0 }, scar: { value: 1 } };
  const vh = `uniform sampler2D tP,tN;attribute vec2 iP;attribute vec4 aM;varying vec3 vB;varying vec3 vBN;varying vec4 vM;flat varying float seed;\nvec3 fet(sampler2D t){float f=fract(iP.x/6.2831853)*${F}.;int a=int(f),v=gl_VertexID;ivec2 c=ivec2(v%${W},v/${W});return mix(texelFetch(t,c+ivec2(0,(a%${F})*${rows}),0).xyz,texelFetch(t,c+ivec2(0,((a+1)%${F})*${rows}),0).xyz,fract(f));}\n`;
  const p0 = paint(u), civ = s => s.replace(/pal\[C\]/g, 'civ(C)').replace(/pal\[C==8\?14:C\]/g, 'civ(C)').replace(/pal\[(\d+)\]/g, 'civ($1)');
  const mat = std({ color: 0xffffff }, { ...p0, vsHead: vh, vsn: 'objectNormal=fet(tN);', vs: 'vB=position;vBN=normal;vM=aM;seed=fract(iP.y*.6180339);transformed=fet(tP)*(.94+.11*fract(iP.y*.37));',
    fsHead: p0.fsHead.replace('uniform vec3 pal[16];', '').replace(',seed;', ';flat varying float seed;').replace('float sR,', `vec3 civ(int c){float a=h11(seed*91.+1.),b=h11(seed*57.+3.),d=h11(seed*33.+5.);if(c==0){vec3 s=.5+.5*cos(6.283*(a+vec3(0,.33,.62)));return mix(vec3(dot(s,vec3(.33))),s,.24)*mix(.06,.5,b*b);}if(c==1)return vec3(.68,.66,.62);if(c==2)return d<.45?vec3(.04,.055,.085)*(1.+b):d<.75?vec3(.035,.035,.04):vec3(.24,.19,.12);
      if(c==4){float t=h11(seed*21.+9.);return t<.5?mix(vec3(.75,.44,.29),vec3(.42,.21,.12),t*2.):mix(vec3(.42,.21,.12),vec3(.09,.04,.022),t*2.-1.);}if(c==5)return mix(vec3(.05,.05,.06),vec3(.3,.09,.05),step(.6,a));if(c==6){vec3 s=.5+.5*cos(6.283*(d+vec3(0,.33,.62)));return .3*mix(vec3(dot(s,vec3(.33))),s,.4);}if(c==13)return vec3(.06,.03,.015);if(c==8||c==14)return a<.6?vec3(.012,.009,.008):a<.85?vec3(.09,.04,.018):vec3(.3,.18,.08);return vec3(.02);}\n  float sR,`), color: civ(p0.color) });
  const g = new THREE.BufferGeometry(); g.index = g0.index; for (const k of ['position', 'normal', 'aM']) g.setAttribute(k, g0.attributes[k]); g.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage));
  const M = new THREE.InstancedMesh(g, mat, n); M.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { uniforms: u, vsHead: vh, vs: 'vB=position;vBN=normal;vM=aM;seed=0.;transformed=fet(tP)*(.94+.11*fract(iP.y*.37));' }); M.count = 0; M.frustumCulled = false; M.castShadow = M.receiveShadow = true; f.dispose(); return M;
}

export const SUITS = {
  dawn: { name: 'Dawn flight', c: [0xe9e2d2, 0xe08a2c, 0x1f4a52, 0xffa43c, 0xffffff], scarf: 0xe2552b },
  harbour: { name: 'Harbour watch', c: [0x2c4a5e, 0xd8cfa8, 0x18242e, 0x8fe3d4, 0xffffff], scarf: 0xe8dcae },
  ember: { name: 'Foundry', c: [0x4a3a34, 0xc9502a, 0x231c1b, 0xff7a38, 0xffffff], scarf: 0xf0b13c },
  frost: { name: 'First frost', c: [0xdfe9ec, 0x6f98a8, 0x3a4450, 0xbdf2ff, 0xffffff], scarf: 0x3f7f93 },
};
const col = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
const kitePal = su => { const [a, b, c, d] = su.c; return [col(a, 0.86), col(b), col(c), col(d), col(0), col(c, 0.75), col(0x2a2623), col(0xa89f8c), col(0x4a3226), col(0x15181a), col(d), col(d), col(su.scarf)]; };
const pick = a => a[Math.random() * a.length | 0], SKINS = [0xe0b090, 0xc98f68, 0xa8704a, 0x7d4e33, 0x54331f, 0xd6a07c], HAIRS = [0x17120f, 0x2b1a10, 0x4a2c17, 0x6e4522, 0x8c8479], IRIS = [0x3b2413, 0x5a3a1a, 0x3f5a4a, 0x4a6478];
// slots: 0 jacket 1 white 2 trousers 3 mask 4 skin 5 knit 6 hood/vest 7 metal 8 pouches 9 dark leather 10 glass 13 iris 14 hair
export const GANG = {
  thug: () => [col(pick([0x1d2430, 0x26282c, 0x2c2430])), col(0xd9d4c8), col(pick([0x4b4a40, 0x3a4048, 0x51453a])), col(0xd9d2c2), 0, col(0x17191d), col(pick([0x6b6d70, 0x5e3b34, 0x46584f])), col(0x9a958a), 0, col(0x1c1a19)],
  striker: () => [col(0xc4beb0), col(0xe4dfd2), col(0x22252b), col(0x16181c), 0, col(0x22252b), col(0x9a9484), col(0x8d918f), 0, col(0x191b1f)],
  gunner: () => [col(pick([0x3c5450, 0x4d5340])), col(0xd9d4c8), col(pick([0x5a5344, 0x3b3d3c])), col(0xb7b1a2), 0, col(0x20272a), col(0x2a2f2c), col(0x85898a), col(0x5b4b34), col(0x1a1b1c), col(0xe89a2e)],
  bruiser: () => [col(0x241d1b), col(0xcfc9ba), col(0x33363c), col(0xc7a13e), 0, col(0xcac4b6), col(0x3a3532), col(0x8c7a55), 0, col(0x211a17)],
};
const gangPal = k => { const p = GANG[k](); p[4] = col(pick(SKINS)); p[8] ||= col(0x222222); p[13] = col(pick(IRIS), 0.55); p[14] = col(pick(HAIRS)); return p; };
const KINDS = { kite: 0, thug: 1, striker: 2, gunner: 3, bruiser: 4, blank: 5, tome: 6, ines: 6, lina: 6, bento: 6 };
export { col, SKINS as SKIN_TONES };

export class Figure {
  constructor(scene, { body, palette, geo, scale = 1 }) {
    this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body); scene.add(this.root);
    this.b = {}; const bones = [];
    for (const n of NAMES) { const [p, x, y, z] = J[n], b = new THREE.Bone(), q = p ? J[p] : null; b.position.set(x - (q ? q[1] : 0), y - (q ? q[2] : 0), z - (q ? q[3] : 0)); b.name = n; this.b[n] = b; bones.push(b); if (p) this.b[p].add(b); }
    this.u = { pal: { value: Array.from({ length: 16 }, () => new THREE.Color(0.2, 0.2, 0.2)) }, kind: { value: KINDS[body] ?? 10 }, flash: { value: 0 }, wrap: { value: 0 }, storm: { value: 0 }, scar: { value: 1 }, seed: { value: Math.random() } };
    this.colors(palette || (GANG[body] ? gangPal(body) : []));
    this.mat = std({ color: 0xffffff }, paint(this.u)); this.lods = [0, 1].map(l => new THREE.SkinnedMesh(geo || GEO[body + l], this.mat)); this.mesh = this.lods[0]; this.gripR = 0; this.gripL = 0; this.g = 0.35;
    this.body.position.y = -0.98; this.pivot = new THREE.Group(); this.root.remove(this.body); this.root.add(this.pivot); this.pivot.add(this.body);
    this.body.add(this.b.hips); this.body.add(...this.lods); this.body.updateMatrixWorld(true);
    const sk = new THREE.Skeleton(bones); this.lods.forEach((m, i) => { m.bind(sk); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.visible = i === 1; });
    this.root.scale.setScalar(scale); this.scale = scale; this.hipY = J.hips[2];
    this.tq = {}; for (const n of NAMES) this.tq[n] = new THREE.Quaternion();
    this.hipOff = new THREE.Vector3(); this.k = 14; this.co = BONES.map(() => new THREE.Quaternion()); this.cp = new THREE.Vector3(); this.cid = null; this.cw = 0;
  }
  colors(p) { p.forEach((c, i) => c && this.u.pal.value[i].copy(c)); }
  // pose: { bone: [x,y,z] } in radians; anything absent goes to rest
  pose(p, dt, k = this.k) {
    const a = 1 - Math.exp(-dt * k); this.g += ((p.grip ?? 0.35) - this.g) * Math.min(1, a * 1.5);
    for (const [s, n] of [[1, 'L'], [-1, 'R']]) { const g = Math.max(this.g, this['grip' + n]); this.b['fi' + n].rotation.set(0, 0, -s * g * 1.45); this.b['fj' + n].rotation.set(0, 0, -s * g * 1.75); this.b['tb' + n].rotation.set(0, s * g * 0.85, -s * g * 0.55); }
    if (LOD.cam) { const near = LOD.force >= 0 ? LOD.force === 0 : LOD.cam.position.distanceToSquared(this.root.position) < LOD.near * LOD.near; this.lods[0].visible = near; this.lods[1].visible = !near; }
    if (p.q) { this.stale = true; this.play(p, dt); this.b.hips.position.set(this.hipOff.x, this.hipY + this.hipOff.y, this.hipOff.z); return; } this.cid = null; const soft = this.hero && k < 20, a2 = 1 - Math.exp(-dt * k * 1.9); if (soft && !this.fq) { this.fq = {}; for (const n of BODYB) this.fq[n] = new THREE.Quaternion(); this.fo = new THREE.Vector3(); this.stale = true; }
    for (const n of BODYB) { const e = p[n]; this.tq[n].setFromEuler(EU.set(e ? e[0] : 0, e ? e[1] : 0, e ? e[2] : 0)); if (!soft) this.b[n].quaternion.slerp(this.tq[n], a); else { const f = this.fq[n]; if (this.stale) f.copy(this.b[n].quaternion); f.slerp(this.tq[n], a2); this.b[n].quaternion.slerp(f, a2); } }
    const h = p.off || Z3; TV.set(h[0], h[1], h[2]); if (!soft) this.hipOff.lerp(TV, a); else { if (this.stale) this.fo.copy(this.hipOff); this.fo.lerp(TV, a2); this.hipOff.lerp(this.fo, a2); } this.stale = !soft;
    this.b.hips.position.set(this.hipOff.x, this.hipY + this.hipOff.y, this.hipOff.z);
  }
  // motion capture is followed exactly; whatever pose we came from melts away over the first moments
  play(p, dt) {
    if (p.id !== this.cid) { this.cid = p.id; this.cw = 1; BONES.forEach((n, i) => { this.co[i].copy(this.b[n].quaternion).multiply(QA.fromArray(p.q, i * 4).invert()); }); this.cp.copy(this.hipOff).sub(TV.fromArray(p.off)); }
    this.cw *= Math.exp(-dt * (this.ease ?? 13)); const w = this.cw * this.cw * (3 - 2 * this.cw);
    for (let i = 0; i < BONES.length; i++) this.b[BONES[i]].quaternion.fromArray(p.q, i * 4).premultiply(QB.copy(QI).slerp(this.co[i], w));
    this.hipOff.fromArray(p.off).addScaledVector(this.cp, w);
  }
  // point an arm (or leg) straight at a world position
  aim(up, lo, target, w = 1) {
    const b = this.b[up], par = b.parent; par.updateWorldMatrix(true, false);
    b.getWorldPosition(TV); const d = TV2.copy(target).sub(TV).normalize(); par.getWorldQuaternion(QA).invert(); d.applyQuaternion(QA);
    QB.setFromUnitVectors(up[2] === 'L' ? XP : XN, d); b.quaternion.slerp(QB, w); this.b[lo].quaternion.slerp(QI, w * 0.85);
  }
  // Never an open star: if the hands drift too far apart, both arms (or only the free one) fold in just enough.
  fold(max, busy, dt) {
    const b = this.b, H = (s, qa, qf, o) => o.copy(b['ha' + s].position).applyQuaternion(qf).add(b['fa' + s].position).applyQuaternion(qa).add(b['ua' + s].position), A = this.reachMax ??= b.uaL.position.distanceTo(b.uaR.position) + 2 * (b.faL.position.length() + b.haL.position.length());
    const q = this.fd ??= { a: new THREE.Quaternion(), f: new THREE.Quaternion(), L: [-0.6, -1.05, -1.45], R: [-0.6, 1.05, 1.45], tL: new THREE.Quaternion(), eL: new THREE.Quaternion(), tR: new THREE.Quaternion(), eR: new THREE.Quaternion(), pL: new THREE.Vector3(), pR: new THREE.Vector3() };
    if (!q.set) { q.set = 1; for (const s of ['L', 'R']) { q['t' + s].setFromEuler(EU.set(q[s][0], 0, q[s][1])); q['e' + s].setFromEuler(EU.set(0, q[s][2], 0)); } }
    const span = w => { for (const s of ['L', 'R']) { const u = s === busy ? 0 : w; H(s, q.a.copy(b['ua' + s].quaternion).slerp(q['t' + s], u * u), q.f.copy(b['fa' + s].quaternion).slerp(q['e' + s], Math.min(1, u * 1.7)), q['p' + s]); } return q.pL.distanceTo(q.pR) / A; };
    let hi = 0; if (span(0) > max) { let lo = 0; hi = 1; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (span(m) > max) lo = m; else hi = m; } }
    this.fw ??= { L: 0, R: 0 }; const e = 1 - Math.exp(-dt * 15); // each arm eases in and out on its own
    for (const s of ['L', 'R']) { const h = this.fw[s] += ((s === busy ? 0 : hi) - this.fw[s]) * e; if (h > 0.004) { b['ua' + s].quaternion.slerp(q['t' + s], h * h); b['fa' + s].quaternion.slerp(q['e' + s], Math.min(1, h * 1.7)); } }
  }
  // the same for the legs in the air: no cartwheel splits, the thighs stay within about 65 degrees of each other
  close(dt, on) {
    const L = this.b.thL.quaternion, R = this.b.thR.quaternion, c = this.cl ??= { n: new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75, 0, 0)), q: new THREE.Quaternion(), a: new THREE.Vector3(), b: new THREE.Vector3(), w: 0 };
    const open = w => c.a.set(0, -1, 0).applyQuaternion(c.q.copy(L).slerp(c.n, w)).angleTo(c.b.set(0, -1, 0).applyQuaternion(c.q.copy(R).slerp(c.n, w)));
    let hi = 0; if (on && open(0) > 1.13) { let lo = 0; hi = 1; for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (open(m) > 1.13) lo = m; else hi = m; } }
    c.w += (hi - c.w) * (1 - Math.exp(-dt * 22)); if (c.w > 0.004) { L.slerp(c.n, c.w); R.slerp(c.n, c.w); }
  }
  // bend an arm or leg so that its end sits exactly on a world position; `pole` is where the elbow or knee points
  reach(up, lo, end, target, pole, w = 1) {
    const A = this.b[up], B = this.b[lo], l1 = B.position.length(), l2 = this.b[end].position.length(), side = up[2] === 'L' ? 1 : -1, arm = up[0] === 'u';
    A.parent.updateWorldMatrix(true, false); const S = A.getWorldPosition(new THREE.Vector3()), d = new THREE.Vector3().copy(target).sub(S), L = Math.min(Math.max(d.length(), Math.abs(l1 - l2) + 0.05), (l1 + l2) * 0.995); d.normalize();
    const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), q = new THREE.Vector3().copy(pole).addScaledVector(d, -pole.dot(d)).normalize(), e = new THREE.Vector3().copy(d).multiplyScalar(c).addScaledVector(q, Math.sqrt(Math.max(0, 1 - c * c)));
    const f = d.clone().multiplyScalar(L).addScaledVector(e, -l1).normalize(), n = new THREE.Vector3().crossVectors(e, f).normalize(), m = new THREE.Matrix4(), m0 = new THREE.Matrix4(), W = new THREE.Quaternion(), P = new THREE.Quaternion();
    // the hinge: elbows close towards the front of the body, knees towards the back
    const r = arm ? new THREE.Vector3(side, 0, 0) : new THREE.Vector3(0, -1, 0), h = arm ? new THREE.Vector3(0, -side, 0) : new THREE.Vector3(1, 0, 0), q0 = new THREE.Quaternion().setFromRotationMatrix(m0.makeBasis(r, h, r.clone().cross(h))).invert();
    A.parent.getWorldQuaternion(P);
    const W1 = new THREE.Quaternion().setFromRotationMatrix(m.makeBasis(e, n, e.clone().cross(n))).multiply(q0); W.setFromRotationMatrix(m.makeBasis(f, n, f.clone().cross(n))).multiply(q0);
    A.quaternion.slerp(P.invert().multiply(W1), w); B.quaternion.slerp(W1.invert().multiply(W), w);
  }
  // turn a hand or foot to a world direction: x and y are where its own sideways and upward axes should point
  turnTo(n, x, y, w = 1) {
    const b = this.b[n], z = new THREE.Vector3().crossVectors(x, y).normalize(), Y = new THREE.Vector3().crossVectors(z, x).normalize(); b.parent.updateWorldMatrix(true, false); b.parent.getWorldQuaternion(QA).invert(); QB.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x.clone().normalize(), Y, z)); b.quaternion.slerp(QA.multiply(QB), w);
  }
  dispose() { this.root.removeFromParent(); this.mat.dispose(); this.mesh.skeleton.dispose(); }
}
const BODYB = NAMES.filter(n => !/^(fi|fj|tb)/.test(n));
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
  jump: sym({ hips: [0.05, 0, 0], spine: [-0.06, 0, 0], chest: [-0.08, 0, 0], head: [0.03, 0, 0], uaL: [-0.95, 0, -0.95], faL: [0, -1.05, 0], uaR: [0.45, 0, 1.05], faR: [0, 0.95, 0], thL: [-1.15, 0, 0.05], shL: [1.5, 0, 0], thR: [0.15, 0, -0.05], shR: [0.55, 0, 0], ftR: [0.6, 0, 0], ftL: [0.3, 0, 0] }),
  fall: t => { const s = Math.sin(t * 2.6), c = Math.cos(t * 2.6); return sym({ hips: [0.14, 0.05 * s, 0], spine: [0.04, -0.05 * s, 0], chest: [0.02, -0.06 * s, 0], head: [0.2, 0.04 * s, 0], uaL: [-0.45 + 0.16 * s, 0, -0.88], uaR: [-0.25 - 0.16 * s, 0, 0.92], faL: [0, -1.15 - 0.12 * c, 0], faR: [0, 1.05 - 0.12 * c, 0], thL: [-0.8 + 0.12 * s, 0, 0.09], shL: [1.3 + 0.1 * c, 0, 0], thR: [-0.05 - 0.12 * s, 0, -0.08], shR: [0.8 - 0.1 * c, 0, 0], ftL: [0.45, 0, 0], ftR: [0.6, 0, 0] }); },
  dive: t => sym({ spine: [-0.06, 0, 0], chest: [-0.1, 0, 0], head: [-0.35, 0, 0], ua: [0.42, 0, -1.2 + Math.sin(t * 13) * 0.02], fa: [0, -0.06, 0], th: [0.06, 0, 0.05], shL: [0.12, 0, 0], shR: [0.35, 0, 0], ft: [0.85, 0, 0] }),
  // u: -1 start of the arc, 0 bottom, 1 top
  swing: (u, h, t, lag = u, bank = 0) => {
    const L = h > 0 ? 'L' : 'R', O = h > 0 ? 'R' : 'L', m = h > 0 ? 1 : -1, R = v => (v + Math.sqrt(v * v + 0.09)) / 2, up = R(u) - 0.1, dn = R(-u) - 0.1, lu = R(lag) - 0.1, ld = R(-lag) - 0.1, mid = Math.exp(-u * u * 5), p = {};
    p.hips = [-0.1 - up * 0.42 + dn * 0.3 + mid * 0.1, m * 0.18 + bank * 0.2, bank * 0.22]; p.spine = [-0.08 - dn * 0.12 + up * 0.24 - mid * 0.1, m * 0.08, bank * 0.1]; p.chest = [-0.1 - mid * 0.08 + up * 0.08, m * 0.12, bank * 0.08]; p.head = [0.16 - up * 0.28, -m * 0.22 - bank * 0.2, -bank * 0.15];
    p['ua' + O] = [0.2 + dn * 0.35 - up * 0.75, 0, m * 1.08]; p['fa' + O] = [0, m * (0.75 + up * 0.5 + mid * 0.15), 0]; p['ua' + L] = [0, 0, m * 1.3];
    p['th' + L] = [0.34 - lu * 1.6 + ld * 0.12, 0, m * 0.05]; p['sh' + L] = [0.6 + ld * 0.55 - lu * 0.2, 0, 0];
    p['th' + O] = [-0.28 - lu * 0.95 + ld * 0.7, 0, -m * 0.06]; p['sh' + O] = [1.15 - lu * 0.25 + ld * 0.1, 0, 0]; p.ftL = p.ftR = [0.6 + 0.08 * Math.sin(t * 2), 0, 0]; return p;
  },
  zip: sym({ hips: [0.5, 0, 0], spine: [-0.15, 0, 0], chest: [-0.2, 0, 0], head: [-0.5, 0, 0], ua: [0.8, 0, -1.08], fa: [0, -0.35, 0], thL: [-0.6, 0, 0.05], shL: [1.6, 0, 0], thR: [0.55, 0, -0.05], shR: [0.4, 0, 0], ft: [0.7, 0, 0] }),
  pull: sym({ hips: [0.85, 0, 0], spine: [-0.1, 0, 0], chest: [-0.1, 0, 0], head: [-0.75, 0, 0], ua: [-2.1, 0, -1.0], fa: [0, -0.15, 0], thL: [-0.4, 0, 0.05], shL: [1.2, 0, 0], thR: [0.35, 0, -0.05], shR: [0.35, 0, 0], ft: [0.7, 0, 0] }),
  launch: sym({ hips: [0.1, 0, 0], spine: [-0.18, 0, 0], chest: [-0.2, 0, 0], head: [0.14, 0, 0], ua: [0.6, 0, -1.1], fa: [0, -0.45, 0], thL: [-1.35, 0, 0], shL: [1.75, 0, 0], thR: [0.35, 0, 0], shR: [0.12, 0, 0], ft: [0.75, 0, 0] }),
  perch: t => sym({ off: [0, -0.5, -0.05], hips: [0.42, 0, 0], spine: [0.22, 0, 0], chest: [0.12, 0, 0], head: [-0.62, Math.sin(t * 0.6) * 0.3, 0], uaL: [-0.75, 0, -1.2], faL: [0, -0.35, 0], uaR: [-0.3, 0, 1.15], faR: [0, 1.5, 0], thL: [-2.2, 0, 0.42], shL: [2.25, 0, 0], thR: [-1.95, 0, -0.38], shR: [2.2, 0, 0], ftL: [-0.45, 0, 0], ftR: [-0.6, 0, 0] }),
  crawl: (ph, mv) => { const s = Math.sin(ph) * mv; return sym({ off: [0, -0.1, 0.05], hips: [0.1, 0, s * 0.12], spine: [-0.1, 0, -s * 0.1], chest: [-0.18, 0, 0], head: [-0.75, 0, 0], uaL: [-0.95, 0, 0.75 + s * 0.4], uaR: [-0.95, 0, -0.75 + s * 0.4], faL: [0, -0.6, 0.3 - s * 0.3], faR: [0, 0.6, -0.3 - s * 0.3], thL: [-1.1 + s * 0.4, 0, 0.62], thR: [-1.1 - s * 0.4, 0, -0.62], shL: [1.65, 0, 0], shR: [1.65, 0, 0], ft: [0.4, 0, 0] }); },
  // holding still on a wall: hips low and off the wall, knees wide, chest close, looking back over one shoulder
  cling: (t, m) => { const br = Math.sin(t * 1.6) * 0.02, lk = Math.sin(t * 0.45) * 0.22; return sym({ off: [-m * 0.03, -0.38 + br * 0.5, 0.02], hips: [0.42, -m * 0.12, m * 0.16], spine: [0.2 + br, m * 0.14, -m * 0.1], chest: [0.1 + br, m * 0.26, -m * 0.08], head: [-0.5 + br, m * (0.9 + lk), m * 0.1], ua: [-1.1, 0, 0.5], fa: [0, -0.8, 0], th: [-1.2, 0, 1], sh: [1.7, 0, 0], ft: [0.2, 0, 0] }); },
  tuck: sym({ hips: [0.2, 0, 0], spine: [0.55, 0, 0], chest: [0.4, 0, 0], head: [0.4, 0, 0], ua: [-0.95, 0, -0.95], fa: [0, -1.3, 0], th: [-2.15, 0, 0.1], sh: [2.2, 0, 0], ft: [0.4, 0, 0] }),
  loom: sym({ hips: [-0.06, 0.2, 0], spine: [-0.1, 0.06, 0], chest: [-0.12, 0.12, 0], head: [0.3, -0.3, 0], uaL: [0.25, 0, -1.15], faL: [0, -0.35, 0], uaR: [-1.35, 0, 1.2], faR: [0, 0.5, 0], thL: [-0.35, 0, 0.04], shL: [0.75, 0, 0], thR: [0.05, 0, -0.04], shR: [0.2, 0, 0], ft: [0.7, 0, 0] }),
  gather: sym({ hips: [-0.1, 0, 0], spine: [-0.06, 0, 0], chest: [-0.12, 0, 0], head: [-0.1, 0, 0], ua: [-1.05, 0, -0.95], fa: [0, -1.1, 0], thL: [-0.5, 0, 0.08], shL: [1, 0, 0], thR: [0.1, 0, -0.08], shR: [0.45, 0, 0], ft: [0.5, 0, 0] }),
  slump: sym({ off: [0, -0.46, 0], hips: [0.55, 0, 0], spine: [0.35, 0, 0], chest: [0.25, 0, 0], head: [0.35, 0.1, 0], uaL: [-0.7, 0, -1.2], faL: [0, -0.7, 0], uaR: [-0.4, 0, 1.2], faR: [0, 1.1, 0], thL: [-1.8, 0, 0.12], shL: [2.05, 0, 0], thR: [-0.5, 0, -0.12], shR: [1.95, 0, 0], ft: [0.1, 0, 0] }),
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
  heave: sym({ off: [0, -0.16, 0.24], hips: [0.42, 0, 0], spine: [0.22, 0, 0], chest: [0.16, 0, 0], head: [-0.5, 0, 0], ua: [-1.75, 0, -1.25], fa: [0, -0.25, 0], thL: [-0.8, 0, 0.1], shL: [0.8, 0, 0], thR: [0.5, 0, -0.1], shR: [0.4, 0, 0] }),
  wrapped: sym({ spine: [0.1, 0, 0], ua: [0.1, 0, -1.5], fa: [0, -0.2, 0], th: [0, 0, 0.0], sh: [0.05, 0, 0] }),
  aimGun: sym({ off: [0, -0.04, 0], hips: [0, 0.3, 0], chest: [0, -0.15, 0], head: [0, -0.15, 0], uaL: [-1.35, 0, -1.05], faL: [0, -0.5, 0], uaR: [-1.45, 0, 1.45], faR: [0, 0.25, 0], thL: [-0.35, 0, 0.12], shL: [0.4, 0, 0], thR: [0.2, 0, -0.12], shR: [0.35, 0, 0] }),
};

for (const [k, g] of Object.entries({ run: 0.75, jump: 0.3, fall: 0.12, dive: 0.05, swing: 0.95, zip: 0.9, pull: 1, launch: 0.2, perch: 0.05, crawl: 0.05, cling: 0.03, tuck: 0.8, loom: 0.1, gather: 0.5, slump: 0.4, crouch: 0.15, guard: 1, jabL: 1, crossR: 1, kick: 1, upper: 1, slam: 1, windup: 1, hitB: 0.25, lie: 0.3, heave: 0.05, wrapped: 0.9, aimGun: 0.95 })) {
  const p = POSE[k]; if (typeof p === 'function') POSE[k] = (...a) => Object.assign(p(...a), { grip: g }); else p.grip = g;
}

const FLIPS = ['backflip', 'sideflip', 'twist', 'butterfly'];
/* ---------- Kite ---------- */
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), mt = new THREE.Matrix4(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), Yv = new THREE.Vector3(0, 1, 0);
export class Kite extends Figure {
  constructor(scene, suit = 'dawn') {
    super(scene, { body: 'kite', palette: kitePal(SUITS[suit]) });
    this.scene = scene; this.hero = true;
    const metal = std({ vertexColors: true, roughness: 0.35, metalness: 0.6 }, { vsHead: 'attribute float glow;varying float vG;\n', vs: 'vG=glow;', fsHead: 'varying float vG;', emissive: 'totalEmissiveRadiance+=vColor.rgb*vG*(1.6+2.*uNight);' });
    for (const [s, n] of [[1, 'faL'], [-1, 'faR']]) { // cable spools on the forearms
      const g = merge([{ g: cyl(0.056, 0.052, 0.13, 0, 0, 0, 16).rotateZ(Math.PI / 2), c: 0x2a3336 }, { g: cyl(0.06, 0.06, 0.018, 0, 0.035, 0, 16).rotateZ(Math.PI / 2), c: 0xffb04a, e: 1 }, { g: cyl(0.06, 0.06, 0.012, 0, -0.045, 0, 16).rotateZ(Math.PI / 2), c: 0xb8894a }, { g: cyl(0.026, 0.026, 0.07, 0, 0, 0, 12).rotateX(Math.PI / 2).translate(0, 0.06, 0), c: 0x8f9a98 }, { g: box(0.06, 0.02, 0.03, 0.05 * s, 0.06, 0), c: 0x2a3336 }]);
      const m = new THREE.Mesh(g, metal); m.position.set(s * 0.17, 0, 0); m.castShadow = true; this.b[n].add(m);
    }
    this.scarfM = std({ color: SUITS[suit].scarf, roughness: 0.9, side: THREE.DoubleSide }, { vsHead: 'attribute vec2 aT;varying vec2 vT;\n', vs: 'vT=aT;', fsHead: 'varying vec2 vT;', color: `{float e=1.-vT.x;vec3 c=diffuseColor.rgb;if(e>.04&&e<.07||e>.085&&e<.1)c=mix(c,vec3(.95,.8,.55),.75);if(abs(vT.y)>.9)c*=.72;if(e<.025&&fract(vT.y*9.)<.45)discard;c*=.93+.14*vn(vec2(vT.x*260.,vT.y*40.));diffuseColor.rgb=c;}` });
    // the scarf: two cloth tails, simulated
    this.tails = [0, 1].map(i => this.makeTail(i));
    this.up = new THREE.Vector3(0, 1, 0); this.fwd = new THREE.Vector3(0, 0, 1); this.ph = 0; this.spin = 0; this.spinA = new THREE.Vector3(1, 0, 0); this.lean = 0;
  }
  setSuit(s) { this.colors(kitePal(SUITS[s])); this.scarfM.color.set(SUITS[s].scarf); }
  makeTail(i) {
    const n = 15, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 15), 3).setUsage(THREE.DynamicDrawUsage));
    const I = []; for (let k = 0; k < n - 1; k++) for (let e = 0; e < 4; e++) { const a = k * 5 + e; I.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); } g.setIndex(I); const aT = []; for (let k = 0; k < n; k++) for (let e = 0; e < 5; e++) aT.push(k / (n - 1), e / 2 - 1); g.setAttribute('aT', new THREE.Float32BufferAttribute(aT, 2)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, this.scarfM); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; this.scene.add(m);
    return { m, n, p: Array.from({ length: n }, () => new THREE.Vector3()), o: Array.from({ length: n }, () => new THREE.Vector3()), i, seg: i ? 0.075 : 0.092, init: false };
  }
  tail(T, dt, vel, time) {
    this.b.chest.getWorldPosition(v2); const q = this.b.chest.getWorldQuaternion(q1);
    v1.set(T.i ? 0.055 : -0.045, 0.225, -0.115).applyQuaternion(q).add(v2);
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
    for (let k = 0; k < T.n; k++) {
      const p = T.p[k], u = k / (T.n - 1), w = 0.04 + 0.05 * Math.sin(Math.min(1, u * 1.25) * 1.57), tw = Math.sin(k * 0.45 + time * 4) * 0.35; TV.copy(T.p[Math.min(T.n - 1, k + 1)]).sub(T.p[Math.max(0, k - 1)]); TV2.crossVectors(TV, v2).normalize(); TV.crossVectors(TV2, TV).normalize(); const cs = Math.cos(tw), sn = Math.sin(tw);
      for (let e = 0; e < 5; e++) { const s = e / 2 - 1, bow = (1 - s * s) * 0.016 + Math.sin(s * 3.4 + k * 0.55 + T.i * 2) * 0.011, a = s * w * cs - bow * sn, b = s * w * sn + bow * cs; A.setXYZ(k * 5 + e, p.x + TV.x * a + TV2.x * b, p.y + TV.y * a + TV2.y * b, p.z + TV.z * a + TV2.z * b); }
    }
    A.needsUpdate = true; T.m.geometry.computeVertexNormals();
  }

  update(dt, pl, time, act) {
    const v = pl.v, hs = Math.hypot(v.x, v.z), S = pl.state; let P, k = 13;
    const up = v1.set(0, 1, 0), fw = v2.set(Math.sin(pl.yaw), 0, Math.cos(pl.yaw)); let kr = 12; this.lift = 0;
    if (act) { P = act.pose; k = act.k || 26; if (act.up) up.copy(act.up); }
    else if (S === 'ground') {
      this.landT = pl.hardLand > 0.02 ? 0 : (this.landT ?? 9) + dt; if (pl.hardLand > 0.02 && !this.wasHard) this.landS = 0; this.wasHard = pl.hardLand > 0.02; this.landS = (this.landS ?? 9) + dt;
      if (this.landS < 0.75 && hs < 3) P = clip('land', 0.12 + this.landS * 1.35);
      else if (hs > 0.5) { P = gait(this, hs, dt); this.landS = 9; }
      else P = pl.guard ? clip('guard', time) : clip('idle', time);
      if (pl.rollT > 0) P = clip('rollrun', (1 - pl.rollT / 0.85) * 1.32);
    } else if (S === 'swing') {
      const u0 = Math.max(-1, Math.min(1, (pl.ang ?? 0) / 0.95)); if (pl.t < 0.05) { this.su = -1.25; this.sv = 0; } this.sv += ((u0 - this.su) * 70 - this.sv * 8.5) * Math.min(dt, 0.033); this.su += this.sv * Math.min(dt, 0.033); const u = Math.max(-1.3, Math.min(1.25, this.su)); if (pl.t < 0.05) this.sl = -1.1; this.sl += (u - this.sl) * Math.min(1, dt * 7); this.bk = (this.bk || 0) + (Math.max(-1, Math.min(1, (this.lean || 0) * 2)) - (this.bk || 0)) * Math.min(1, dt * 5); P = POSE.swing(u, pl.hand, time, this.sl, this.bk); k = 10;
      up.copy(pl.anchor).sub(pl.p).normalize().lerp(Yv, 0.22).normalize(); if (hs > 2) fw.set(v.x, v.y * 0.4, v.z).normalize(); kr = 9;
    } else if (S === 'launch') { P = POSE.pull; k = 16; fw.copy(v).normalize(); if (Math.abs(fw.y) > 0.9) fw.y *= 0.9; kr = 18; }
    else if (S === 'perch') { P = POSE.perch(time); k = 18; }
    else if (S === 'wall') { const lp = this.lp ??= new THREE.Vector3(), mv = this.wasWall ? Math.min(6, lp.distanceTo(pl.p) / Math.max(dt, 1e-3)) : 0, sp = Math.max(pl.v.length(), mv); lp.copy(pl.p); this.ph += dt * (3 + sp * 0.75);
      if (sp > 8.5) { P = gait(this, sp, dt); up.copy(pl.n); fw.copy(pl.v).normalize(); this.lift = -0.42; } else { P = POSE.crawl(this.ph, Math.min(1, sp / 2.5)); up.set(0, 1, 0); fw.copy(pl.n).negate(); this.lift = 0.06; } kr = 16;
      if (sp > 0.35) { this.still = 0; if (Math.abs(pl.v.y) < 20) this.cm = this.cs === 1 ? -1 : 1; } else { this.still = (this.still ?? 0) + dt; if (this.still > 0.12) { this.cs = this.cm ??= 1; P = POSE.cling(time, this.cs); k = 8; } } }
    else { // air
      if (pl.trick > 0) { const n = FLIPS[pl.trickKind], L = length(n) / 0.72, i = Math.floor(pl.trick / L); P = clip(n, (pl.trick % L) * 0.72, n + i); }
      else if (pl.dive || v.y < -36) { P = POSE.dive(time); k = 8; const d = v3.copy(v).normalize(); up.copy(d).negate().lerp(Yv, 0.05).normalize(); up.set(d.x, d.y, d.z); fw.set(-Math.sin(pl.yaw) * d.y, hs * 0 + Math.hypot(d.x, d.z), -Math.cos(pl.yaw) * d.y); fw.set(-fw.x, -fw.y, -fw.z); kr = 6; }
      else if (pl.zipT > 0) { P = POSE.zip; k = 20; }
      else if (pl.flip > 0) { if (!this.flipN || pl.flip > (this.lastFlip || 0)) this.flipN = FLIPS[(Math.random() * 4) | 0]; P = clip(this.flipN, (1 - pl.flip / pl.flipD) * length(this.flipN)); }
      else if (v.y > 3 && !pl.lofted && pl.t < 0.75) P = clip('leap', pl.t * 1.1);
      else if (v.y > 5) { P = pl.lofted ? POSE.launch : POSE.jump; k = 11; }
      else { P = POSE.fall(time); k = 7; }
      if (hs > 8 && !pl.dive) up.set((v.x / hs) * 0.16, 1, (v.z / hs) * 0.16).normalize();
    }
    this.lastFlip = pl.flip > 0 ? pl.flip : 0; this.wasWall = S === 'wall';
    // bank into turns
    const side = v3.set(-fw.z, 0, fw.x); const turnR = this.lastYaw === undefined ? 0 : Math.atan2(Math.sin(pl.yaw - this.lastYaw), Math.cos(pl.yaw - this.lastYaw)) / Math.max(dt, 1e-3); this.lastYaw = pl.yaw;
    this.lean += (Math.max(-0.55, Math.min(0.55, -turnR * hs * 0.011)) - this.lean) * Math.min(1, dt * 7); if (S !== 'wall' && !act) up.addScaledVector(side, this.lean).normalize();
    // build the orientation: keep "up", make forward perpendicular
    const x = side.crossVectors(up, fw); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const z = fw.crossVectors(x, up); mt.makeBasis(x, up, z); q2.setFromRotationMatrix(mt); this.rq ??= this.root.quaternion.clone(); if (act) { this.root.quaternion.slerp(q2, 1 - Math.exp(-dt * 22)); this.rq.copy(this.root.quaternion); } else { const e = 1 - Math.exp(-dt * kr * 1.9); this.rq.slerp(q2, e); this.root.quaternion.slerp(this.rq, e); }
    // spins
    let ang = 0; const ax = this.spinA; ax.set(1, 0, 0);
    if (act?.spin) { ang = act.spin; ax.set(...(act.axis || [0, 1, 0])); this.spin = 0; }
    else this.spin = 0;
    q1.setFromAxisAngle(ax, ang); this.pivot.quaternion.slerp(q1, ang ? 1 : 1 - Math.exp(-dt * 12));
    this.root.position.copy(pl.p); this.root.position.addScaledVector(up.set(0, 1, 0).applyQuaternion(this.root.quaternion), 0.03 + (S === 'ground' ? 0 : 0)); if (S === 'wall') this.root.position.addScaledVector(pl.n, this.lift < 0 ? 0.55 : 0.12);
    this.ease = S === 'air' && !act ? 9 : 13; this.pose(P, dt, k); if (S !== 'wall' && !act?.load) this.fold(S === 'swing' ? 0.74 : 0.62, S === 'swing' ? (pl.hand > 0 ? 'L' : 'R') : '', dt); this.close(dt, !act && (S === 'air' || S === 'swing' || S === 'launch')); this.root.updateMatrixWorld(true); if (act?.load) this.brace(act.load, pl, dt);
    this.hug = S === 'wall' && !act ? (this.hug ?? 0) + ((this.still > 0.12 ? 1 : 0) - (this.hug ?? 0)) * Math.min(1, dt * (this.still > 0.12 ? 7 : 16)) : 0; if (S !== 'wall') this.still = 0;
    if (this.hug > 0.01) this.stick(pl, time);
    if (S === 'swing') { this.aim(pl.hand > 0 ? 'uaL' : 'uaR', pl.hand > 0 ? 'faL' : 'faR', pl.real, Math.min(1, pl.t * pl.t * 9)); if (this.fq && !this.stale) for (const n of pl.hand > 0 ? ['uaL', 'faL'] : ['uaR', 'faR']) this.fq[n].copy(this.b[n].quaternion); this.root.updateMatrixWorld(true); }
  }
  // Palms and soles flat on the wall: one hand reaching high, the other braced low; one knee drawn up, the other leg long.
  stick(pl, time) {
    const n = pl.n, m = this.cs || 1, b = pl.wallBox, w = this.hug, X = new THREE.Vector3(-n.z, 0, n.x), U = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), pole = new THREE.Vector3(), dir = new THREE.Vector3(), x = new THREE.Vector3();
    const put = (sx, y, off) => { at.copy(pl.p).addScaledVector(n, -0.42 + off).addScaledVector(X, sx); at.y += y; if (b) { at.y = Math.min(at.y, b.y1 - 0.06); if (n.x) at.z = Math.max(b.z0 + 0.08, Math.min(b.z1 - 0.08, at.z)); else at.x = Math.max(b.x0 + 0.08, Math.min(b.x1 - 0.08, at.x)); } return at; };
    for (const [s, k] of [[1, 'L'], [-1, 'R']]) {
      const hi = s === m; // the side that reaches up has the long leg
      put(s * (hi ? 0.42 : 0.3), hi ? -0.7 : -0.5, 0.1); pole.copy(X).multiplyScalar(s).addScaledVector(n, 0.4).addScaledVector(U, hi ? 0.5 : 0.9); this.reach('th' + k, 'sh' + k, 'ft' + k, at, pole, w);
      dir.copy(U).addScaledVector(X, s * (hi ? 0.9 : 0.55)).normalize(); x.crossVectors(n, dir); this.turnTo('ft' + k, x, n, w);
      put(s * (hi ? 0.3 : 0.36), hi ? 0.62 : -0.12, 0.045); pole.copy(X).multiplyScalar(s).addScaledVector(n, 0.7).addScaledVector(U, hi ? -0.4 : 0.35); this.reach('ua' + k, 'fa' + k, 'ha' + k, at, pole, w);
      dir.copy(U).addScaledVector(X, s * (hi ? 0.15 : 0.8)).normalize().multiplyScalar(s); this.turnTo('ha' + k, dir, n, w);
    }
    this.root.updateMatrixWorld(true);
  }
  // Holding something heavy: feet stay planted (or step under the load), palms stay on the thing itself.
  brace(L, pl, dt) {
    const sy = Math.sin(pl.yaw), cy = Math.cos(pl.yaw), X = new THREE.Vector3(cy, 0, -sy), F = new THREE.Vector3(sy, 0, cy), at = new THREE.Vector3(), pole = new THREE.Vector3(), hs = Math.hypot(pl.v.x, pl.v.z);
    this.legW = (this.legW ?? 0) + ((pl.state === 'ground' ? 1 : 0) - (this.legW ?? 0)) * Math.min(1, dt * 14); const mv = this.loadM = (this.loadM ?? 0) + (Math.min(1, hs / 1.2) - (this.loadM ?? 0)) * Math.min(1, dt * 10);
    for (const [s, n, i] of [[1, 'L', 0], [-1, 'R', 1]]) {
      const ph = (L.ph + i * 0.5) % 1, S = L.stride, st = 0.6; let z, y = 0, tip = 0; // on the ground for 60% of the cycle, travelling back exactly as fast as Kite moves on
      if (ph < st) { z = S * (0.5 - ph / st); tip = Math.max(0, ph / st - 0.75) * 1.6; } else { const u = (ph - st) / (1 - st), e = u * u * (3 - 2 * u); z = S * (e - 0.5); y = Math.sin(u * Math.PI) * 0.15; tip = 0.4 * (1 - u) - 0.25 * u; }
      const dx = hs > 0.3 ? pl.v.x / hs : sy, dz = hs > 0.3 ? pl.v.z / hs : cy, f = L.feet[i];
      at.set(pl.p.x, pl.p.y - 0.95 + 0.09 + y * mv, pl.p.z).addScaledVector(X, s * (0.15 + L.wide * (1 - mv * 0.5))).addScaledVector(F, f * (1 - mv)); at.x += dx * z * mv; at.z += dz * z * mv; at.y += Math.max(0, tip) * mv * 0.07;
      pole.copy(F).addScaledVector(X, s * 0.35); this.reach('th' + n, 'sh' + n, 'ft' + n, at, pole, this.legW);
      const t = tip * mv; this.turnTo('ft' + n, new THREE.Vector3().copy(X).addScaledVector(F, -s * 0.22).normalize(), new THREE.Vector3(0, Math.cos(t), 0).addScaledVector(F, Math.sin(t)), this.legW);
      const H = L.hands[i]; if (!H || L.w < 0.01) continue;
      pole.copy(X).multiplyScalar(s).addScaledVector(F, H.palm > 0.5 ? 0.55 : -0.5); pole.y = H.palm > 0.5 ? 0 : -0.7; this.reach('ua' + n, 'fa' + n, 'ha' + n, H.at, pole, L.w);
      if (H.palm > 0.01) { const fx = new THREE.Vector3().copy(X).multiplyScalar(0.75).addScaledVector(F, -s * 0.66), u = H.up, m = fx.addScaledVector(u, -fx.dot(u)).normalize(); this.turnTo('ha' + n, m, u.clone().negate(), H.palm * L.w); }
    }
    this.root.updateMatrixWorld(true);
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
    const l = this.l.find(q => !q.on) || this.l[0]; l.on = true; l.free = null; l.hold = hold; l.t = 0; l.life = life; l.from = from; l.m.visible = true; l.to = to.isVector3 ? null : to; l.to ? to(l.u.b.value) : l.u.b.value.copy(to); return l;
  }
  drop(l) { if (l && l.hold) { l.hold = false; l.life = l.t + 0.45; l.free = l.u.a.value.clone(); } }
  update(dt) {
    for (const l of this.l) if (l.on) {
      l.t += dt; const u = l.u; if (l.to) l.to(u.b.value); if (l.free) u.a.value.lerp(TV.copy(l.free).lerp(u.b.value, 0.25), Math.min(1, dt * 5)); else l.from(u.a.value);
      u.g.value = Math.min(1, l.t / 0.085); u.wob.value = Math.max(0, 0.55 - l.t * 2.4) * 0.9 + (l.free ? 0.35 : 0);
      u.life.value = l.hold ? 1 : Math.max(0, Math.min(1, (l.life - l.t) / 0.3)); if (!l.hold && l.t > l.life) { l.on = false; l.free = null; l.m.visible = false; }
    }
  }
}
