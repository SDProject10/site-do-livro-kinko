// Shared shading: one set of uniforms, one patch that gives every material
// the same sun, haze and city-wide shadow.
import * as THREE from '../vendor/three.module.min.js';
import { RT, RU, GLSL, bakeSky } from './rt.js';

export const U = {
  uTime: { value: 0 }, uInvView: { value: new THREE.Matrix4() },
  uSunDir: { value: new THREE.Vector3(0.6, 0.35, 0.5).normalize() },
  uFogCol: { value: new THREE.Color() }, uFogSun: { value: new THREE.Color() }, uFogDen: { value: 0.0011 },
  uNight: { value: 0 }, uFar: { value: null }, uFarM: { value: new THREE.Matrix4() },
  uZen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uSunC: { value: new THREE.Color() },
  uCloud: { value: 0.5 }, uCloudC: { value: new THREE.Color() }, uCloudD: { value: new THREE.Color() },
  uRooms: { value: 1 }, uHero: { value: new THREE.Vector3() }, uEye: { value: new THREE.Vector3() }, uNR: { value: 0 },
  uWave: { value: new THREE.Vector4(0, 0, -100, 0) }, uRetro: { value: 0 }, uBoom: { value: new THREE.Vector4() }, ...RU, // The Concept's rewrite: centre x and z, how far it has spread, and whether it is still moving
};

export const NOISE = /* glsl */`
float h11(float p){p=fract(p*.1031);p*=p+33.33;p*=p+p;return fract(p);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.2);a*=.5;}return s;}
`;
// A pixel that is not a number, or infinite, turns into a black square once the glow blurs it, and stays in the light history.
// Every stage passes its colour through ok3; the test reads the bits, because drivers may optimise isnan away.
const SAFE = /* glsl */`
float ok1(float v,float e){return (floatBitsToUint(v)&0x7f800000u)==0x7f800000u?e:clamp(v,0.,6e4);}
vec3 ok3(vec3 c){return vec3(ok1(c.r,.04),ok1(c.g,.04),ok1(c.b,.04));}
`;
const DECL = SAFE + /* glsl */`
uniform float uTime,uFogDen,uNight,uRooms;uniform mat4 uInvView,uFarM;uniform vec3 uSunDir,uFogCol,uFogSun,uHero;
uniform highp sampler2D uFar;uniform vec4 uWave;uniform vec4 uBoom;
${NOISE}
float retro(vec3 w){return smoothstep(0.,14.,uWave.z-distance(w.xz,uWave.xy));}
vec3 rPal(float h){h=fract(h)*5.;return h<1.?vec3(.84,.75,.58):h<2.?vec3(.13,.47,.45):h<3.?vec3(.78,.29,.2):h<4.?vec3(.86,.61,.24):vec3(.44,.68,.72);}
vec3 rWall(vec3 c){return rPal(dot(c,vec3(13.7,7.3,5.1))*1.7);}
vec3 rNeon(float h){h=fract(h*7.13)*3.;return h<1.?vec3(.1,1.,.9):h<2.?vec3(1.,.28,.4):vec3(1.,.66,.2);}
float farShadow(vec3 w){
  vec4 q=uFarM*vec4(w,1.);vec3 c=q.xyz/q.w;
  if(c.x<.002||c.x>.998||c.y<.002||c.y>.998||c.z>1.)return 1.;
  vec2 ts=1./vec2(textureSize(uFar,0));vec2 st=c.xy/ts-.5;vec2 f=fract(st);vec2 b=(floor(st)+.5)*ts;
  float z=c.z-.0011;
  vec4 s=step(vec4(z),vec4(texture2D(uFar,b).r,texture2D(uFar,b+vec2(ts.x,0)).r,texture2D(uFar,b+vec2(0,ts.y)).r,texture2D(uFar,b+ts).r));
  return mix(mix(s.x,s.y,f.x),mix(s.z,s.w,f.x),f.y);
}
vec3 haze(vec3 c,vec3 w,vec3 cam){
  vec3 d=w-cam;float L=max(length(d),1e-4);d/=L;
  float hf=exp(-max(0.,(w.y+cam.y)*.5)*.009);
  float f=1.-exp(-L*uFogDen*mix(.3,1.2,hf));
  float s=pow(max(dot(d,uSunDir),0.),6.);
  return mix(c,mix(uFogCol,uFogSun,s),f);
}
`;
const lights = THREE.ShaderChunk.lights_fragment_begin.replace(
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= farShadow( wPos + wNrm * .25 );');

const texts = new Map(); // materials written with the same shader text share one compiled program
const textId = p => { const k = [p.vsHead, p.vs, p.vsn, p.fsHead, p.color, p.rough, p.metal, p.normal, p.emissive, p.rt].join('\u0001'); if (!texts.has(k)) texts.set(k, 'k' + texts.size); return texts.get(k); };
const traced = new Set(); // materials with mirror reflections: rebuilt when ray tracing is switched
export function setRT(v) { if (RT.on === v) return; RT.on = v; traced.forEach(m => { m.needsUpdate = true; }); }
const RTDEF = () => `#define RTL ${RT.on}\n#define RTSTEPS ${RT.on > 1 ? 110 : 72}\n`;
// rt: how mirror-like the surface is, 0..1; p: { vsHead, vs (after begin_vertex), fsHead, color (after color_fragment), rough, normal, emissive }
export function patch(m, p = {}) {
  const id = textId(p);
  m.customProgramCacheKey = () => id + (p.rt ? 'r' + RT.on : ''); if (p.rt) traced.add(m);
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, p.uniforms || {});
    sh.vertexShader = 'uniform float uTime;\n' + (p.vsHead || '') + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (p.vsn || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (p.vs || ''));
    let f = sh.fragmentShader;
    const lit = f.includes('#include <lights_fragment_begin>');
    f = f.replace('#include <lights_fragment_begin>', lights)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${lit ? 'vec3 wPos=(uInvView*vec4(-vViewPosition,1.)).xyz;vec3 wNrm=mat3(uInvView)*vNormal;wNrm=dot(wNrm,wNrm)>1e-10?normalize(wNrm):vec3(0,1,0);vec3 wCam=uInvView[3].xyz;' : ''}\n${p.color || ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (p.rough || ''))
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (p.metal || ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (p.normal || ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (p.emissive || ''));
    const ray = p.rt && RT.on; if (ray) f = f.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n{float rk=${p.rt};if(rk>.02){vec3 rn=normalize(mat3(uInvView)*normal);radiance=mix(radiance,ok3(rmirror(wPos,normalize(wPos-wCam),rn,wNrm)),clamp(rk,0.,1.));}}`);
    if (lit) f = f.replace('#include <fog_fragment>', 'if(uBoom.w>.01){vec3 bl=uBoom.xyz-wPos;float b2=dot(bl,bl);gl_FragColor.rgb+=(diffuseColor.rgb+.03)*vec3(1.,.46,.16)*uBoom.w*26.*(.25+.75*max(0.,dot(bl,wNrm)/sqrt(b2+.01)))/(1.+b2*.09);}gl_FragColor.rgb=ok3(haze(ok3(gl_FragColor.rgb),wPos,wCam));if(uWave.w>.5)gl_FragColor.rgb+=vec3(2.4,3.4,3.2)*exp(-abs(uWave.z-distance(wPos.xz,uWave.xy)-5.)*.16);');
    sh.fragmentShader = DECL + (ray ? RTDEF() + GLSL : '') + (p.fsHead || '') + '\n' + f;
  };
  return m;
}
export const std = (o, p) => patch(new THREE.MeshStandardMaterial(o), p);

// Merge plain geometries; each part may carry a colour and a "glow" amount.
export function merge(parts) {
  let n = 0; const gs = parts.map(q => { const g = q.g.index ? q.g.toNonIndexed() : q.g; n += g.attributes.position.count; return g; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), E = new Float32Array(n);
  let o = 0; const c = new THREE.Color();
  gs.forEach((g, i) => {
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); c.set(parts[i].c ?? 0xffffff);
    const k = g.attributes.position.count, gl = parts[i].e || 0;
    for (let a = 0; a < k; a++) { C[(o + a) * 3] = c.r; C[(o + a) * 3 + 1] = c.g; C[(o + a) * 3 + 2] = c.b; E[o + a] = gl; }
    o += k;
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('glow', new THREE.BufferAttribute(E, 1));
  return g;
}
export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
export const cyl = (a, b, h, x = 0, y = 0, z = 0, s = 10) => new THREE.CylinderGeometry(a, b, h, s).translate(x, y, z);

/* ---------- sky ---------- */
const SKYF = /* glsl */`
uniform float uTime,uNight,uCloud,uRetro;uniform vec3 uSunDir,uZen,uHor,uSunC,uCloudC,uCloudD,uFogCol,uFogSun;varying vec3 vD;
${NOISE}
vec3 sky(vec3 d){
  float y=max(d.y,0.),s=max(dot(d,uSunDir),0.);
  vec3 c=mix(uHor,uZen,1.-exp(-y*3.6));
  c=mix(c,mix(uFogCol,uFogSun,pow(s,6.)),exp(-y*9.)*.85);
  c+=uSunC*(pow(s,24.)*.16+pow(s,220.)*.5);
  float disc=smoothstep(.99945,.9997,dot(d,uSunDir));
  c+=uSunC*disc*mix(26.,3.,uNight);
  if(uNight>.4&&d.y>0.){vec3 q=d*220.;vec3 i=floor(q);vec3 r=h33(i);float st=step(.9965,r.x)*smoothstep(.5,.0,length(fract(q)-.5));c+=st*(uNight-.4)*2.2*mix(vec3(1,.85,.7),vec3(.7,.85,1.),r.y)*smoothstep(0.,.3,d.y);}
  if(uRetro>.5&&d.y>0.){ // the sky the old magazines promised: a ringed world and its moon
    vec3 pc=normalize(vec3(-.62,.4,-.68)),pu=normalize(cross(vec3(0,1,0),pc)),pv=cross(pc,pu);
    if(dot(d,pc)>0.){vec2 q=vec2(dot(d,pu),dot(d,pv))/.17;float r=length(q);vec2 e=vec2(q.x*.94+q.y*.34,q.y*.94-q.x*.34);float rr=length(vec2(e.x,e.y/.27)),lit=smoothstep(-.7,.8,dot(q,vec2(.6,.6)));
      float ring=smoothstep(1.3,1.36,rr)*smoothstep(2.25,2.15,rr)*(.45+.55*step(.3,abs(fract(rr*4.3)-.5)));vec3 rc=vec3(1.05,.86,.6),pl=mix(vec3(.95,.5,.32),vec3(1.05,.8,.55),smoothstep(-.4,.4,sin(e.y*13.+fbm(e*3.)*2.5)))*(.3+.9*lit);
      if(e.y>0.)c=mix(c,rc,ring*.62);c=mix(c,pl,smoothstep(1.,.98,r)*.9);if(e.y<=0.)c=mix(c,rc,ring*.75);
      vec2 m=(q-vec2(2.7,1.15))/.2;c=mix(c,vec3(.75,.95,.92)*(.35+.8*smoothstep(-.6,.7,m.x+m.y)),smoothstep(1.,.95,length(m))*.85);}
  }
  if(d.y>.015){
    vec2 p=d.xz/(d.y+.12)*1.15+uTime*.0035;
    float n=fbm(p*1.3+fbm(p*2.6)*.55);
    float cov=smoothstep(1.-uCloud,1.-uCloud+.34,n);
    vec2 sd=normalize(uSunDir.xz)*.11;
    float n2=fbm((p+sd)*1.3+fbm((p+sd)*2.6)*.55);
    float lit=clamp(.55+(n-n2)*3.4,0.,1.);
    vec3 cc=mix(uCloudD,uCloudC,lit)+uSunC*pow(s,14.)*.35*(1.-cov*.5);
    c=mix(c,cc,cov*smoothstep(.015,.16,d.y)*.92);
    float ci=fbm(vec2(p.x*.7+3.,p.y*3.2)+uTime*.002);
    c=mix(c,uCloudC,smoothstep(.52,.86,ci)*.3*smoothstep(.1,.5,d.y));
  }
  return c;
}`;
export function makeSky(env) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: !env, uniforms: U,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: SKYF + (env ? /* glsl */`
    void main(){vec3 d=normalize(vD);vec3 c=sky(d);
      // a rough skyline, so glass has a city to reflect
      float a=atan(d.z,d.x)*16.;float hh=.05+.34*h11(floor(a)+3.)*(.5+.5*sin(a*.37));
      vec3 b=mix(uFogCol*.55,uFogCol*.25,h11(floor(a)))+vec3(1.,.72,.4)*uNight*.25*step(.6,h21(floor(vec2(a*6.,d.y*60.))));
      c=mix(c,b,smoothstep(hh+.01,hh-.01,d.y)*.9);
      if(d.y<0.)c=mix(b,uFogCol*.22,smoothstep(0.,-.3,d.y));
      c=mix(vec3(dot(c,vec3(.3,.55,.15)))*vec3(1.06,1.,.93),c,.5);gl_FragColor=vec4(min(c,vec3(12.)),1.);}` : `void main(){gl_FragColor=vec4(sky(normalize(vD)),1.);}`),
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m);
  s.frustumCulled = false; s.renderOrder = env ? -10 : 9; return s; // the visible sky is drawn last, only where nothing covers it
}

export const TIMES = {
  gold: { name: 'Golden hour', sun: [-0.62, 0.3, 0.55], sunC: 0xffb873, sunI: 5.2, zen: 0x2d5f9e, hor: 0xf3c595, fog: 0xc9a68d, fogS: 0xffc78a, den: 0.00088, night: 0.22, cloud: 0.53, cc: 0xffe0bd, cd: 0x9b8597, env: 1.5 },
  noon: { name: 'Clear day', sun: [0.42, 0.78, 0.36], sunC: 0xfff0dc, sunI: 4.4, zen: 0x1f61b5, hor: 0xb5d6ea, fog: 0xa9c4d6, fogS: 0xe8ecec, den: 0.00062, night: 0, cloud: 0.5, cc: 0xffffff, cd: 0xa9b8c9, env: 2.6 },
  dusk: { name: 'Dusk', sun: [0.75, 0.11, -0.5], sunC: 0xff7a4a, sunI: 3.1, zen: 0x2b4a78, hor: 0xf0976c, fog: 0x8f7a7e, fogS: 0xff9a68, den: 0.00105, night: 0.72, cloud: 0.56, cc: 0xff9f7c, cd: 0x54486f, env: 1.5 },
  night: { name: 'Night', sun: [0.4, 0.62, -0.5], sunC: 0x9db8ff, sunI: 0.85, zen: 0x070d22, hor: 0x24345a, fog: 0x1e2b48, fogS: 0x3b4c77, den: 0.00095, night: 1, cloud: 0.45, cc: 0x4a5a80, cd: 0x141c33, env: 1.9 },
  retro: { name: 'Tomorrow', world: 'new', sun: [0.55, 0.3, 0.62], sunC: 0xffc890, sunI: 4.4, zen: 0x146a80, hor: 0xffcf9c, fog: 0xd6ab90, fogS: 0xffd8a2, den: 0.0008, night: 0.42, cloud: 0.42, cc: 0xfff0d6, cd: 0xb98290, env: 1.6 },
};

export class Atmosphere {
  constructor(renderer, scene) {
    this.r = renderer; this.scene = scene; this.sky = makeSky(false); scene.add(this.sky);
    this.envScene = new THREE.Scene(); this.envSky = makeSky(true); this.envScene.add(this.envSky);
    this.pm = new THREE.PMREMGenerator(renderer);
    this.sun = new THREE.DirectionalLight(0xffffff, 4); this.sun.castShadow = true;
    const c = this.sun.shadow.camera; c.left = c.bottom = -70; c.right = c.top = 70; c.near = 1; c.far = 420;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05;
    scene.add(this.sun, this.sun.target);
  }
  setShadow(size) {
    this.sun.castShadow = size > 0;
    if (size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
  }
  apply(key, casters, farSize) {
    const t = TIMES[key]; this.key = key; this.t = t;
    U.uSunDir.value.set(...t.sun).normalize();
    U.uZen.value.set(t.zen); U.uHor.value.set(t.hor); U.uFogCol.value.set(t.fog); U.uFogSun.value.set(t.fogS);
    U.uSunC.value.set(t.sunC); U.uFogDen.value = t.den; U.uNight.value = t.night; U.uCloud.value = t.cloud;
    U.uCloudC.value.set(t.cc); U.uCloudD.value.set(t.cd);
    this.sun.color.set(t.sunC); this.sun.intensity = t.sunI; U.uSunL.value.set(t.sunC).multiplyScalar(t.sunI / Math.PI); U.uEnvI.value = t.env; bakeSky(this.r, this.skyB ||= makeSky(false));
    this.env?.dispose(); this.env = this.pm.fromScene(this.envScene, 0, 0.1, 100);
    this.scene.environment = this.env.texture; this.scene.environmentIntensity = t.env;
    this.bakeFar(casters, farSize);
  }
  // One sun depth map for the whole static city, baked when the time of day changes.
  bakeFar(casters, size) {
    const d = U.uSunDir.value, cam = new THREE.OrthographicCamera(-960, 960, 960, -960, 10, 3200);
    cam.position.copy(d).multiplyScalar(1500); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    this.farRT?.dispose(); this.farRT?.depthTexture?.dispose();
    const rt = this.farRT = new THREE.WebGLRenderTarget(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    rt.depthTexture = new THREE.DepthTexture(size, size, THREE.UnsignedIntType);
    const s = new THREE.Scene(); s.overrideMaterial = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const home = casters.map(c => c.parent); casters.forEach(c => s.add(c));
    this.r.setRenderTarget(rt); this.r.clear(); this.r.render(s, cam); this.r.setRenderTarget(null);
    casters.forEach((c, i) => home[i]?.add(c));
    U.uFar.value = rt.depthTexture;
    U.uFarM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  }
  follow(p) {
    const s = this.sun, d = U.uSunDir.value, r = 140 / (s.shadow.mapSize.x || 2048);
    // snap to texels so shadows do not crawl
    const q = p.clone(); q.x = Math.round(q.x / (r * 8)) * r * 8; q.y = Math.round(q.y / (r * 8)) * r * 8; q.z = Math.round(q.z / (r * 8)) * r * 8;
    s.target.position.copy(q); s.position.copy(q).addScaledVector(d, 220); s.target.updateMatrixWorld();
  }
}

/* ---------- post-processing ---------- */
const FSV = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Post {
  constructor(r) {
    this.r = r; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.sc = new THREE.Scene(); this.sc.add(this.quad); this.cam = new THREE.Camera();
    this.prev = new THREE.Matrix4(); this.first = true;
    const M = (fs, un, extra) => new THREE.ShaderMaterial({ uniforms: un, vertexShader: FSV, fragmentShader: SAFE + 'varying vec2 u;\n' + fs, depthTest: false, depthWrite: false, ...extra });
    this.mDown = M(`uniform sampler2D t;uniform vec2 px;uniform float th;void main(){
      vec3 c=min(ok3(texture2D(t,u).rgb),vec3(64.))*.25;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=min(ok3(texture2D(t,u+o*px).rgb),vec3(24.))*.125;c+=min(ok3(texture2D(t,u+o*px*.5).rgb),vec3(24.))*.0625;}
      if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*2.6,l);}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } });
    this.mUp = M(`uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(t,u+vec2(x,y)*px).rgb*w;}gl_FragColor=vec4(c/16.,1.);}`,
      { t: { value: null }, px: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mAO = M(`uniform sampler2D d;uniform mat4 ip;uniform mat4 pj;uniform vec2 px;uniform float seed;
      vec3 vp(vec2 q){ivec2 n=textureSize(d,0),i=clamp(ivec2(floor(q*vec2(n))),ivec2(0),n-1);vec4 p=ip*vec4((vec2(i)+.5)*px*2.-1.,texelFetch(d,i,0).r*2.-1.,1.);return p.xyz/p.w;}
      vec2 ctr(){return min((floor(gl_FragCoord.xy)*STEP+.5)*px,1.-.5*px);} // the middle of one depth pixel: between two, rounding picks a side at random and draws lines
      float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec2 m=ctr();vec3 p=vp(m);if(-p.z>420.){gl_FragColor=vec4(1);return;}
      vec3 a=vp(m+vec2(px.x,0))-p,a2=p-vp(m-vec2(px.x,0)),b=vp(m+vec2(0,px.y))-p,b2=p-vp(m-vec2(0,px.y));
      if(abs(a2.z)<abs(a.z))a=a2;if(abs(b2.z)<abs(b.z))b=b2;vec3 n=cross(a,b);n=dot(n,n)>0.?n/max(length(n),1e-12):vec3(0,0,1);
      float R=clamp(-p.z*.05,.55,5.),o=0.,an=h(gl_FragCoord.xy)*6.283;
      for(int i=0;i<AOS;i++){float k=(float(i)+.5)/float(AOS);float r=sqrt(k)*R/-p.z;an+=2.399;
        vec2 q=m+vec2(cos(an)*pj[0][0],sin(an)*pj[1][1])*r*.5;vec3 v=vp(q)-p;float l=dot(v,v);
        o+=max(0.,dot(v,n)-.02*-p.z*.05)/(l+.01*R)*smoothstep(R*R*2.5,0.,l)*R;}
      gl_FragColor=vec4(clamp(1.-ok1(o,0.)/float(AOS)*1.5,0.,1.));}`,
      { d: { value: null }, ip: { value: new THREE.Matrix4() }, pj: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, seed: { value: 0 } }, { defines: { AOS: 10, STEP: '2.' } });
    this.mBlur = M(`uniform sampler2D t;uniform vec2 px;void main(){float s=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++)s+=texture2D(t,u+(vec2(x,y)+.5)*px).r;gl_FragColor=vec4(s/16.);}`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mRays = M(`uniform sampler2D t,d;uniform vec2 s;uniform float k;void main(){vec2 q=u,dl=(s-u)/36.*.92;float w=1.;vec3 c=vec3(0);
      float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5);q+=dl*j;
      for(int i=0;i<36;i++){float z=texture2D(d,q).r;if(z>.99999)c+=min(ok3(texture2D(t,q).rgb),vec3(5.))*w;w*=.955;q+=dl;}gl_FragColor=vec4(c/36.*k,1.);}`,
      { t: { value: null }, d: { value: null }, s: { value: new THREE.Vector2() }, k: { value: 0 } });
    this.mOut = M(`uniform sampler2D t,d,b,ao,ry,gi;uniform vec2 gpx,nf;uniform float giK;uniform mat4 rp;uniform float mb,sp,time,aoK,hurt,focus,sat,flash,aspect;uniform vec2 hero;
      vec3 aces(vec3 x){x*=1.22;mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),o=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(o*x,0.,1.);}
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){
        float z=texture2D(d,u).r;vec4 pv=rp*vec4(u*2.-1.,z*2.-1.,1.);vec2 vel=(u-(pv.xy/pv.w*.5+.5))*mb;
        vec2 rc=u-hero;float rl=length(rc*vec2(aspect,1.));
        vel+=rc*sp*.05*smoothstep(.22,.95,rl);
        float vl=length(vel);vel*=min(1.,.045/max(vl,1e-5));
        float near=smoothstep(.9925,.9972,z);vel*=near;
        float j=h(gl_FragCoord.xy+time)-.5;vec3 c=vec3(0);float n=0.;
        if(vl>.0006)for(int i=0;i<TAPS;i++){vec2 q=u+vel*((float(i)+j+.5)/float(TAPS)-.5);float w=smoothstep(.990,.9965,texture2D(d,q).r)+.02;c+=ok3(texture2D(t,q).rgb)*w;n+=w;}
        else{c=ok3(texture2D(t,u).rgb);n=1.;}
        c/=n;if(near<1.)c=mix(ok3(texture2D(t,u).rgb),c,near);
        float ca=.0016*smoothstep(.3,1.,rl)*(1.+sp*2.);
        if(vl<.0006){c.r=mix(c.r,ok1(texture2D(t,u+rc*ca).r,.04),.5);c.b=mix(c.b,ok1(texture2D(t,u-rc*ca).b,.04),.5);}
        c*=mix(1.,texture2D(ao,u).r,aoK);
        if(giK>0.&&z<1.){float L=2.*nf.x*nf.y/(nf.y+nf.x-(2.*z-1.)*(nf.y-nf.x));vec2 q=u/gpx-.5,f=fract(q);vec2 o=(floor(q)+.5)*gpx;vec3 g=vec3(0);float gw=1e-4;
          for(int i=0;i<4;i++){vec2 e=vec2(i&1,i>>1);vec4 s=texture2D(gi,o+e*gpx);float k=(abs(1.-e.x-f.x)+.02)*(abs(1.-e.y-f.y)+.02)*exp(-abs(s.a-L)/(L*.03+.04));g+=s.rgb*k;gw+=k;}
          c*=mix(vec3(1),gw>.001?clamp(g/gw,.42,1.6):vec3(1),giK);}
        c+=texture2D(b,u).rgb*.085+texture2D(ry,u).rgb;
        c=aces(c);
        float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat*(1.-focus*.55));
        c=mix(c,c*vec3(.95,1.,1.03)+vec3(.004,.01,.016)*(1.-l),.45);c=mix(c,smoothstep(0.,1.,c),.22);
        c=mix(c,vec3(.75,.06,.05)*(.4+l),hurt*smoothstep(.35,1.,rl));
        c*=1.-.32*smoothstep(.45,1.25,rl);c+=flash;
        c=mix(c*12.92,1.055*pow(max(c,vec3(0)),vec3(1./2.4))-.055,step(.0031308,c));
        gl_FragColor=vec4(c+(h(gl_FragCoord.xy*1.3+time)-.5)*.022,1.);}`,
      { t: { value: null }, d: { value: null }, b: { value: null }, ao: { value: null }, ry: { value: null }, gi: { value: null }, gpx: { value: new THREE.Vector2(1, 1) }, nf: { value: new THREE.Vector2(0.25, 4200) }, giK: { value: 0 }, rp: { value: new THREE.Matrix4() }, mb: { value: 0.5 }, sp: { value: 0 }, time: { value: 0 }, aoK: { value: 1 }, hurt: { value: 0 }, focus: { value: 0 }, sat: { value: 1.12 }, flash: { value: 0 }, aspect: { value: 1 }, hero: { value: new THREE.Vector2(0.5, 0.45) } },
      { defines: { TAPS: 10 } });
    this.gi = null; this.white1 = 0;
    this.mGB = M(`uniform sampler2D t;uniform vec2 px;uniform float st;void main(){vec4 c=texture2D(t,u);vec3 s=c.rgb*1.5;float w=1.5;for(int x=-2;x<=2;x++)for(int y=-2;y<=2;y++){if(x==0&&y==0)continue;vec4 q=texture2D(t,u+vec2(x,y)*px*st);float k=exp(-float(x*x+y*y)*.18)*exp(-abs(q.a-c.a)/(c.a*.02+.03));s+=q.rgb*k;w+=k;}gl_FragColor=vec4(s/w,c.a);}`, { t: { value: null }, px: { value: new THREE.Vector2() }, st: { value: 1 } });
    this.mCopy = M('uniform sampler2D t;void main(){gl_FragColor=texture2D(t,u);}', { t: { value: null } });
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true;
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
  }
  size(w, h, q) {
    this.q = q; w = Math.max(2, w | 0); h = Math.max(2, h | 0); this.w = w; this.h = h;
    [this.rt, this.aoRT, this.aoB, this.ray, ...(this.mips || [])].forEach(t => t?.dispose());
    const HF = { type: THREE.HalfFloatType, depthBuffer: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q.msaa });
    this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
    this.mips = []; let a = w, b = h;
    for (let i = 0; i < 6 && Math.min(a, b) > 12; i++) { a = Math.ceil(a / 2); b = Math.ceil(b / 2); this.mips.push(new THREE.WebGLRenderTarget(a, b, HF)); }
    const old = this.gi; this.gi = null; if (q.rt) this.gi = [0, 1, 2, 3].map(() => new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), HF)); if (this.giOn !== q.rt) { this.giOn = q.rt; this.mGI?.dispose(); this.mGI = q.rt ? this.giMat() : null; } const kept = !!(old && this.gi); if (kept) { const ac = this.r.autoClear; this.r.autoClear = false; this.mCopy.uniforms.t.value = old[1].texture; this.pass(this.mCopy, this.gi[1]); this.r.autoClear = ac; } old?.forEach(t => t.dispose());
    const s = q.aoFull ? 1 : 2;
    if (q.ao) { this.aoRT = new THREE.WebGLRenderTarget(Math.ceil(w / s), Math.ceil(h / s), { depthBuffer: false }); this.aoB = this.aoRT.clone(); if (this.mAO.defines.AOS !== q.ao || this.mAO.defines.STEP !== s + '.') { this.mAO.defines.AOS = q.ao; this.mAO.defines.STEP = s + '.'; this.mAO.needsUpdate = true; } } else this.aoRT = this.aoB = null;
    this.ray = q.rays ? new THREE.WebGLRenderTarget(Math.ceil(w / 4), Math.ceil(h / 4), HF) : null;
    if (this.mOut.defines.TAPS !== q.taps) { this.mOut.defines.TAPS = q.taps; this.mOut.needsUpdate = true; } this.first = !kept;
  }
  // ray-traced ambient light: rays leave every surface; what they find (sky, a sunlit wall, a dark alley) tints and shades it
  giMat() {
    return new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: FSV, uniforms: { ...U, d: { value: null }, hist: { value: null }, ip: { value: new THREE.Matrix4() }, rp: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, seed: { value: 0 }, keep: { value: 0 } },
      fragmentShader: DECL + RTDEF() + GLSL + `varying vec2 u;uniform sampler2D d,hist;uniform mat4 ip,rp;uniform vec2 px;uniform float seed,keep;
      vec3 vp(vec2 q){ivec2 n=textureSize(d,0),i=clamp(ivec2(floor(q*vec2(n))),ivec2(0),n-1);vec4 p=ip*vec4((vec2(i)+.5)*px*2.-1.,texelFetch(d,i,0).r*2.-1.,1.);return p.xyz/p.w;}
      vec2 ctr(){return min((floor(gl_FragCoord.xy)*STEP+.5)*px,1.-.5*px);} // the middle of one depth pixel: between two, rounding picks a side at random and draws lines
      void main(){vec2 m=ctr();float z=texture2D(d,m).r;vec3 p=vp(m);float L=-p.z;if(z>=1.||L>420.){gl_FragColor=vec4(1.,1.,1.,min(L,9e3));return;}
      vec3 a=vp(m+vec2(px.x,0))-p,a2=p-vp(m-vec2(px.x,0)),b=vp(m+vec2(0,px.y))-p,b2=p-vp(m-vec2(0,px.y));if(abs(a2.z)<abs(a.z))a=a2;if(abs(b2.z)<abs(b.z))b=b2;
      vec3 cn=cross(a,b);cn=dot(cn,cn)>0.?cn/max(length(cn),1e-12):vec3(0,0,1);vec3 n=normalize(mat3(uInvView)*cn),w=(uInvView*vec4(p,1.)).xyz+n*(.05+L*.003);vec3 t1=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),t2=cross(n,t1);
      vec3 s=vec3(0),ref=mix(uFogCol*.36,mix(uHor,uZen,.5),n.y*.5+.5);ref=mix(vec3(dot(ref,vec3(.3,.55,.15))),ref,.6)*.43+uNight*uNight*.2;
      for(int i=0;i<RAYS;i++){vec2 r=vec2(h21(gl_FragCoord.xy+vec2(seed*37.+float(i)*11.,seed*5.)),h21(gl_FragCoord.yx*1.3+vec2(seed*13.,seed*29.+float(i)*7.)));float ph=r.x*6.2832,q=sqrt(r.y);vec3 dir=normalize(t1*cos(ph)*q+t2*sin(ph)*q+n*sqrt(max(0.,1.-r.y)));float t,g;vec3 P,N;s+=min(ok3(rtrace(w,dir,130.,true,t,P,N,g)),vec3(2.2));}
      vec3 k=s/float(RAYS)/max(ref,vec3(.012));k=mix(vec3(dot(k,vec3(.3,.5,.2))),k,.8);float sun=max(0.,dot(n,uSunDir))*farShadow(w);k=mix(vec3(1),min(k,vec3(3.)),.9*(1.-.6*smoothstep(0.,.35,sun))*(1.-.45*uNight));
      vec4 c=rp*vec4(m*2.-1.,z*2.-1.,1.);vec2 h=c.xy/c.w*.5+.5+u-m;vec4 H=texture2D(hist,h);H.rgb=ok3(H.rgb);float ok=step(abs(h.x-.5),.5)*step(abs(h.y-.5),.5)*step(abs(H.a-c.w),c.w*.06+.05)*keep;gl_FragColor=vec4(ok>0.?mix(ok3(k),H.rgb,ok):mix(vec3(1),ok3(k),.3),L);}`,
      defines: { STEP: '2.', RAYS: RT.on > 1 ? 3 : 1 } });
  }
  // Lays down the depth of walls and ground first, with no colour, so the costly shading only runs on what can be seen.
  setSolids(meshes) {
    const m = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }), s = this.solids = new THREE.Scene(); s.matrixWorldAutoUpdate = false;
    for (const q of meshes) { let c; if (q.isInstancedMesh) { c = new THREE.InstancedMesh(q.geometry, m, q.count); c.instanceMatrix = q.instanceMatrix; c.boundingSphere = q.boundingSphere; } else c = new THREE.Mesh(q.geometry, m); q.updateWorldMatrix(true, false); c.matrixWorld.copy(q.matrixWorld); c.frustumCulled = q.frustumCulled; s.add(c); }
  }
  pass(m, to) { this.quad.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  render(scene, cam, sunDir, dt) {
    const r = this.r, q = this.q, o = this.mOut.uniforms;
    const ac = r.autoClear; r.autoClear = false; r.setRenderTarget(this.rt); r.clear();
    if (this.solids) r.render(this.solids, cam);
    r.render(scene, cam); this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
    if (this.aoRT) {
      const a = this.mAO.uniforms; a.d.value = this.rt.depthTexture; a.ip.value.copy(cam.projectionMatrixInverse); a.pj.value.copy(cam.projectionMatrix); a.px.value.set(1 / this.w, 1 / this.h);
      this.pass(this.mAO, this.aoRT); this.mBlur.uniforms.t.value = this.aoRT.texture; this.mBlur.uniforms.px.value.set(1 / this.aoRT.width, 1 / this.aoRT.height); this.pass(this.mBlur, this.aoB);
    }
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse), rp = (this.first ? vp : this.prev).clone().multiply(vp.clone().invert()); o.giK.value = 0;
    if (this.mGI) {
      const g = this.mGI.uniforms, G = this.gi, w = G[0].width, h = G[0].height; this.giN = (this.giN || 0) + 1; g.d.value = this.rt.depthTexture; g.hist.value = G[1].texture; g.ip.value.copy(cam.projectionMatrixInverse); g.rp.value.copy(rp); g.px.value.set(1 / this.w, 1 / this.h); g.seed.value = this.giN % 61; g.keep.value = this.first ? 0 : RT.on > 1 ? 0.88 : 0.93;
      this.pass(this.mGI, G[0]); const b = this.mGB.uniforms; b.px.value.set(1 / w, 1 / h); b.t.value = G[0].texture; b.st.value = 1; this.pass(this.mGB, G[2]); b.t.value = G[2].texture; b.st.value = 3; this.pass(this.mGB, G[3]); [G[0], G[1]] = [G[1], G[0]];
      o.gi.value = G[3].texture; o.gpx.value.set(1 / w, 1 / h); o.nf.value.set(cam.near, cam.far); o.giK.value = 1;
    }
    const d = this.mDown.uniforms; let src = this.rt;
    this.mips.forEach((m, i) => { d.t.value = src.texture; d.px.value.set(1 / src.width, 1 / src.height); d.th.value = i ? 0 : 0.95; this.pass(this.mDown, m); src = m; });
    for (let i = this.mips.length - 1; i > 0; i--) { const s = this.mips[i]; this.mUp.uniforms.t.value = s.texture; this.mUp.uniforms.px.value.set(1 / s.width, 1 / s.height); this.pass(this.mUp, this.mips[i - 1]); }
    if (this.ray) {
      const s = sunDir.clone().multiplyScalar(1000).add(cam.position).project(cam), f = new THREE.Vector3(); cam.getWorldDirection(f);
      const k = Math.max(0, f.dot(sunDir)); const u = this.mRays.uniforms;
      u.t.value = this.rt.texture; u.d.value = this.rt.depthTexture; u.s.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); u.k.value = k > 0.05 ? Math.min(1, k * 1.4) * 0.3 : 0;
      if (u.k.value) this.pass(this.mRays, this.ray);
      o.ry.value = u.k.value ? this.ray.texture : this.black;
    } else o.ry.value = this.black;
    o.rp.value.copy(rp); this.prev.copy(vp); this.first = false;
    o.t.value = this.rt.texture; o.d.value = this.rt.depthTexture; o.b.value = this.mips[0].texture; o.ao.value = this.aoB ? this.aoB.texture : this.white; o.aoK.value = this.aoB ? (this.mGI ? 0.5 : 0.85) : 0;
    o.aspect.value = this.w / this.h; o.mb.value = Math.min(1, 0.0085 / Math.max(dt, 0.001)) * (this.blurK ?? 1);
    this.pass(this.mOut, null); r.autoClear = ac;
  }
}
