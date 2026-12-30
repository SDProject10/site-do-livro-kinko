// The court, the arena round it, light, ball, marks on the floor and small effects. The arenas come from Blender with their light already
// baked by its film renderer (models/worlds.py); here the main light, its shadows, reflections and movement are added.
import { THREE, v3, clamp, rgb, model, paint, texture, wireTexture, glowTexture, sculpted } from './assets.js';
import { Config, Venues } from './shared.js';
import * as film from './film.js';
export { film };
const C = Config.Court, PI = Math.PI;
export const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('#view'), antialias: false, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
export const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(80, 1, .05, 460); scene.add(camera);
const sun = new THREE.DirectionalLight('#fff', 2); scene.add(sun, sun.target); sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
export const show = () => { renderer.info.reset(); film.render(renderer, scene, camera, U.time.value); };

// ---- how each arena is lit and graded. key: the moving light with shadows
const LIGHT = {
  club: { key: 1.35, color: '#fff3df', box: 13, sky: ['#dfe9f2', '#f4efe6'], exposure: 1.02, tint: [1.02, 1, .97], low: [.004, .008, .018], sat: 1.1, bloom: .055, cut: 1.5, glow: 3.2, spec: .8, fill: .35 },
  sunset: { key: 4.2, color: '#ffb070', box: 22, sky: ['#4b6cb0', '#ffb27c'], exposure: 1.0, tint: [1.03, 1, .96], low: [.02, .008, .03], sat: 1.12, bloom: .075, cut: 1.7, glow: 3.4, spec: 1, shaft: '#ff9a4d', shaftK: .5, fill: .5 },
  rooftop: { key: 1.7, color: '#ffe3c0', box: 13, sky: ['#0b1238', '#c2566a'], exposure: 1.22, tint: [1, .99, 1.04], low: [.012, .008, .035], sat: 1.14, bloom: .085, cut: 1.1, glow: 3.6, spec: 1, fill: .6 },
  arena: { key: 2.0, color: '#f3f6ff', box: 13, sky: ['#050a1c', '#0d1738'], exposure: 1.08, tint: [.99, 1, 1.04], low: [.004, .01, .035], sat: 1.12, bloom: .08, cut: 1.25, glow: 3.0, spec: 1, fill: 1.1 },
};
const U = { time: { value: 0 }, joy: { value: 0 }, wind: { value: 0 }, amb: { value: 1 }, roof: { value: 0 }, fill: { value: .3 } };

// ---- materials that take their light from the bake. Texture places come from the position (metres), so nothing stretches
const PROJECT = `
  vec3 gN = normalize(vPlaceN), gA = abs(gN); vec2 gUv = (gA.y > gA.x && gA.y > gA.z ? vPlace.xz : gA.x > gA.z ? vec2(vPlace.z, vPlace.y) : vPlace.xy) * grainK;`;
const BUMP = `
  { vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(gUv), s1 = dFdy(gUv); vec3 c1 = cross(q1, normal), c0 = cross(normal, q0), T = c1 * s0.x + c0 * s1.x, Bt = c1 * s0.y + c0 * s1.y; float d = max(dot(T, T), dot(Bt, Bt)); vec3 m = texture2D(bumpTex, gUv).xyz * 2. - 1.; m.xy *= bumpK; if (d > 0.) normal = normalize(mat3(T * inversesqrt(d), Bt * inversesqrt(d), normal) * m); }`;
const TEX = { concrete: [.35, 1, .85, 0], plaster: [.45, .7, .88, 0], tile: [.5, 1, .7, 0], wood: [.55, 1, .5, 0], fabric: [2.2, .8, .95, 0], metal: [.8, .7, .36, .3], sand: [.3, 1, .95, 0], rock: [.25, 2.4, .95, 0], gloss: [.8, .12, .24, 0], leaf: [1, 0, .55, 0], plain: [1, 0, .9, 0] };
function lit(kind, o = {}) { // o.inst: many copies with their own colour and light; o.map: a floor with its light in a picture
  const [k, bump, rough, metal] = TEX[kind], src = { rock: 'concrete', gloss: 'metal', leaf: null, plain: null }[kind] === undefined ? kind : { rock: 'concrete', gloss: 'metal', leaf: null, plain: null }[kind];
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: metal, vertexColors: !o.map && !o.inst, side: ['leaf', 'fabric'].includes(kind) ? THREE.DoubleSide : THREE.FrontSide, color: o.color || '#fff' });
  const u = m.u = { grainK: { value: o.k || k }, bumpK: { value: bump }, colorTex: { value: src && texture(src + '_c', true) }, bumpTex: { value: src && texture(src + '_n') }, floorTex: { value: o.map || null }, floorK: { value: o.range || 1 }, floorAt: { value: new THREE.Vector2(1 / (o.w || 1), 1 / (o.d || 1)) }, ...U };
  m.customProgramCacheKey = () => kind + (o.inst ? 'i' : '') + (o.map ? 'm' : '') + (o.sway || '') + (o.turf ? 't' : '');
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      varying vec3 vPlace, vPlaceN, vLit, vDye; varying float vHigh; uniform float time, wind; ${o.inst ? 'attribute vec4 dye; attribute vec3 tint, lightUp, lightSide;' : o.map ? '' : 'attribute vec3 light;'}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      vPlace = position; vPlaceN = normal; vHigh = (modelMatrix * ${o.inst ? 'instanceMatrix * ' : ''}vec4(position, 1.)).y; ${o.sway ? `{ float h = max(0., position.y - ${o.sway === 'palm' ? '2.' : '.3'}); vec4 a = instanceMatrix * vec4(0., 0., 0., 1.); float w = sin(time * 1.1 + a.x * 1.7 + a.z) * .6 + sin(time * 2.7 + a.z * 2.3 + position.x * 1.5) * .25; transformed.xz += vec2(.8, .5) * w * h * h * ${o.sway === 'palm' ? '.0042' : '.012'} * wind; transformed.y += sin(time * 3.1 + position.x * 3. + position.z * 2.) * .02 * wind * min(1., h); }` : ''}
      ${o.inst ? 'vDye = mix(dye.rgb, dye.rgb * tint, dye.a); vec3 wn = normalize(mat3(instanceMatrix) * normal); vLit = mix(mix(lightSide * .45, lightSide, clamp(wn.y + 1., 0., 1.)), lightUp, clamp(wn.y, 0., 1.));' : o.map ? '' : 'vLit = light;'}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPlace, vPlaceN, vLit, vDye; varying float vHigh; uniform float roof, grainK, bumpK, floorK; uniform vec2 floorAt; uniform sampler2D colorTex, bumpTex, floorTex; vec3 gLit;`)
      .replace('#include <map_fragment>', `${PROJECT} ${o.map ? 'vec2 fUv = vec2(vPlace.x * floorAt.x + .5, .5 - vPlace.z * floorAt.y); gLit = texture2D(floorTex, fUv).rgb; gLit *= gLit * floorK;' : 'gLit = vLit;'}
        ${o.turf ? `float far = clamp(length(vViewPosition) / 16., 0., 1.); vec2 g2 = mat2(.8, -.6, .6, .8) * gUv * .37; vec3 tA = texture2D(colorTex, gUv).rgb, tB = texture2D(colorTex, g2).rgb; float sweep = .5 + .5 * sin(vPlace.x * 3.1416 + sin(vPlace.z * .7) * .25), patchy = .5 + .13 * sin(vPlace.x * .9 + sin(vPlace.z * .53) * 1.7) * sin(vPlace.z * .71 + sin(vPlace.x * .47) * 1.9) + .10 * sin(vPlace.x * 2.3 + vPlace.z * 1.3 + sin(vPlace.z * 1.9)) * sin(vPlace.z * 2.9 - vPlace.x * .8);
          vec3 fibre = mix(tA, sqrt(tA * tB) * 1.06, .45); fibre = mix(fibre, vec3(.62), far * .35); diffuseColor.rgb *= fibre * 1.42 * (.93 + .12 * sweep) * (.86 + .22 * patchy); float sand = smoothstep(.45, .85, patchy + (tB.g - .55) * .35) * .15; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .52, .38) * fibre * 1.3, sand * ${o.turf === 'line' ? '.5' : '1.'});`
      : src ? `diffuseColor.rgb *= texture2D(colorTex, gUv).rgb * ${kind === 'gloss' ? '1.' : '1.38'};` : ''}
        ${o.inst ? 'diffuseColor.rgb *= vDye;' : ''}`)
      .replace('#include <normal_fragment_maps>', src && bump ? BUMP : '')
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        irradiance = gLit * 3.14159; iblIrradiance = vec3(0.); { float l = dot(gLit, vec3(.3, .55, .15)); radiance *= clamp(l * 1.6, .06, 1.); }
        { float k = 1. - ${kind === 'fabric' ? '0.' : 'roof'} * smoothstep(4.6, 6.2, vHigh); reflectedLight.directDiffuse *= k; reflectedLight.directSpecular *= k; radiance *= mix(.25, 1., k); }`) // under a roof the main light comes from the lamps: nothing above them may catch it, or thin edges glitter like wire
      .replace('#include <opaque_fragment>', kind === 'leaf' ? 'outgoingLight += diffuseColor.rgb * gLit * .35;\n#include <opaque_fragment>' : 'outgoingLight = mix(outgoingLight, min(outgoingLight, vec3(1.6)), roof);\n#include <opaque_fragment>');
  };
  return m;
}
// skin, cloth and hair of the players, all in one drawing. surf: roughness, weave, and what it is (1 skin, 2 shirt, 3 eyelid, 4 hair)
export function bodyMat(trim, number) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true }), u = m.u = { bumpTex: { value: texture('fabric_n') }, grainK: { value: 6 }, bumpK: { value: .55 }, trim: { value: new THREE.Color(trim) }, blink: { value: 0 }, fill: U.fill, plate: { value: number }, clear: { value: 0 } }; // clear: your own shoulders are not drawn in front of your eyes
  m.customProgramCacheKey = () => 'body';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 surf; varying vec3 vPlace, vPlaceN, vSurf; uniform float blink;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vPlace = position; vPlaceN = normal; vSurf = surf; if (surf.z > 2.5 && surf.z < 3.5) { vec2 e = vec2(1.632, -.0868), d = transformed.yz - e; float a = blink * .82, c = cos(a), n = sin(a); transformed.yz = e + vec2(d.x * c + d.y * n, d.y * c - d.x * n); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlace, vPlaceN, vSurf; uniform sampler2D bumpTex, plate; uniform float grainK, bumpK, fill, clear; uniform vec3 trim;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (abs(vPlace.x) < .42 && vPlace.y > .9 && length(vViewPosition) < clear) discard;')
      .replace('#include <map_fragment>', `${PROJECT}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vSurf.z > 1.5 && vSurf.z < 2.5 && abs(vPlace.x) < .235) { float b = vPlace.y - 1.245 + .42 * vPlace.x, fw = fwidth(b) + 1e-5; float band = smoothstep(.021 + fw, .021, abs(b)) + smoothstep(.005 + fw, .005, abs(b + .036)); if (gN.z > .25) { vec2 q = (vPlace.xy - vec2(-.095, 1.075)) / vec2(.19, .235); band = q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1. ? texture2D(plate, q).r : 0.; } diffuseColor.rgb = mix(diffuseColor.rgb, trim, clamp(band, 0., 1.)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vSurf.x;')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n iblIrradiance *= 1.7; irradiance += vec3(1., .97, .93) * fill * (.45 + .55 * clamp(dot(normal, normalize(vViewPosition)), 0., 1.));')
      .replace('#include <normal_fragment_maps>', `if (vSurf.y > .5) ${BUMP}`)
      .replace('#include <opaque_fragment>', `{ float nv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.), rim = pow(1. - nv, 3.); vec3 all = outgoingLight; if (vSurf.z > .5 && vSurf.z < 1.5) outgoingLight += diffuseColor.rgb * vec3(1., .42, .26) * dot(all, vec3(.33)) * (.25 + 1.3 * rim); else if (vSurf.y > .5) outgoingLight += all * rim * .35; }\n#include <opaque_fragment>`);
  };
  return m;
}
export const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .85, ...o });

// ---- court
const frame = std('#fff', { roughness: .34, metalness: .6 }); frame.onBeforeCompile = s => { s.uniforms.roof = U.roof; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float roof;').replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, min(outgoingLight, diffuseColor.rgb * 1.5 + .12), roof);\n#include <opaque_fragment>'); };
const clampMat = std('#c4ced6', { roughness: .22, metalness: .95 });
const wires = (color, thick) => { const t = wireTexture(color, thick); return t; };
const fence = std('#fff', { transparent: true, side: THREE.DoubleSide, depthWrite: false, roughness: .5, metalness: .3, opacity: .95 }), netMat = std('#fff', { map: wires('#1a232c', 8), transparent: true, side: THREE.DoubleSide, opacity: .96, depthWrite: false }), tape = std('#f7f9fa', { side: THREE.DoubleSide, roughness: .7 });
// glass: a clear pane that mirrors the arena, stronger the flatter you look at it, with polished edges and a trace of green
const glass = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  uniforms: { room: { value: null }, lo: { value: v3(-20, 0, -20) }, hi: { value: v3(20, 9, 20) }, eye: { value: v3(0, 2, 0) }, tint: { value: new THREE.Color('#bfe9ee') }, bright: { value: .6 }, sharp: { value: 1 }, size: { value: 1 } },
  vertexShader: 'varying vec2 q; varying vec3 w, n; uniform float size; attribute vec2 span; varying vec2 s; void main(){ q = uv; s = span; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `varying vec2 q, s; varying vec3 w, n; uniform samplerCube room; uniform vec3 lo, hi, eye, tint; uniform float bright, sharp;
  void main(){ vec3 v = normalize(w - cameraPosition), N = dot(v, n) > 0. ? -n : n, r = reflect(v, N); vec3 a = (hi - w) / r, b = (lo - w) / r, m = max(a, b); float t = min(min(m.x, m.y), m.z); vec3 p = w + r * t - eye; float f = 1. - max(dot(-v, N), 0.); f = .055 + .945 * f * f * f * f * f;
    vec2 e = min(q, 1. - q) * s; float edge = min(e.x, e.y), line = smoothstep(.03, .012, edge), seam = smoothstep(.09, .0, edge);
    vec3 c = min(textureCube(room, vec3(p.x, p.y, p.z), sharp).rgb, vec3(5.)); float band = smoothstep(.0, .1, fract((q.x * s.x + q.y * s.y * .55) * .31 + w.x * .07 + w.z * .05)) * smoothstep(.42, .3, fract((q.x * s.x + q.y * s.y * .55) * .31 + w.x * .07 + w.z * .05));
    float smear = .5 + .5 * sin(q.x * 9. + sin(q.y * 5.) * 2.); vec3 light = tint * bright; float body = .05 + .03 * band + .008 * smear + .06 * seam; vec3 o = c * (f * 1.15 + .02) + light * body + light * line * .55; gl_FragColor = vec4(o, clamp(f * .8 + body * .9 + line * .5, 0., 1.));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }` });
const turfs = []; const court = new THREE.Group(); scene.add(court);
export async function buildCourt() {
  const m = await model('court'), pick = { frame, clamp: clampMat, fence, net: netMat, tape };
  for (const p of m.meshes) {
    if (p.material === 'glass') continue;
    const uv = p.geometry.attributes.uv; // the models' texture coordinates are metres
    if (uv) { const k = { fence: 10, net: 22 }[p.material] || 1; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k); }
    const o = new THREE.Mesh(p.geometry, pick[p.material] || frame); o.castShadow = ['frame', 'tape', 'net'].includes(p.material); o.receiveShadow = p.material !== 'fence'; if (p.material === 'fence') o.renderOrder = 3; if (p.material === 'net') { o.renderOrder = 2; o.castShadow = false; } if (['turf', 'line'].includes(p.material)) { o.what = p.material; turfs.push(o); } court.add(o);
  }
  // panes of 12 mm glass, all in one mesh
  const L = C.halfLength, W = C.halfWidth, P = [], N = [], UVs = [], S = [], I = [], pane = (w, h, x, y, z, side) => { const n = P.length / 3; w -= .012; h -= .012; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { P.push(x + (side ? 0 : a * w / 2), y + b * h / 2, z + (side ? a * w / 2 : 0)); N.push(side ? 1 : 0, 0, side ? 0 : 1); UVs.push(a / 2 + .5, b / 2 + .5); S.push(w, h); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  for (const e of [-1, 1]) { for (let i = 0; i < 5; i++) pane(2, 3, -W + 1 + 2 * i, 1.5, e * (L + .006)); for (const s of [-1, 1]) { pane(2, 3, s * (W + .006), 1.5, e * 9, 1); pane(2, 2, s * (W + .006), 1, e * 7, 1); } }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', P, 3], ['normal', N, 3], ['uv', UVs, 2], ['span', S, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(I); const o = new THREE.Mesh(g, glass); o.renderOrder = 4; o.frustumCulled = false; court.add(o);
}

// ---- sky and sea
const NOISE = `float h(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + 1.), f.x), f.y), f.z); }
  float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return s; }`;
const SKY = `uniform vec3 top, low, sun, dir; uniform float disc, stars, cloud, time; ${NOISE}
  vec3 skyAt(vec3 v, float full){ float y = max(v.y, 0.), s = max(dot(v, dir), 0.); vec3 c = mix(low, top, pow(y, .5)); c = mix(c, mix(low, sun, .5) * 1.25, disc * pow(s, 3.) * (1. - y) * .75); c += sun * disc * (pow(s, 420.) * .8 + pow(s, 28.) * .5);
    if (full > .5) { c += sun * disc * smoothstep(.99965, .9998, s) * 26.; vec3 q = vec3(v.xz / (y + .13) * vec2(.55, 1.15), time * .008); float d = fbm(q * 1.35), k = smoothstep(.5 - cloud * .06, .78, d) * smoothstep(.015, .16, y) * cloud; float rim = smoothstep(.0, .25, d - fbm(q * 1.35 + vec3(dir.x, dir.z, 0.) * .14)); vec3 lit = mix(mix(low, top, .55) * .8, sun * 1.7, clamp(rim + pow(s, 6.) * .6, 0., 1.)); c = mix(c, lit, k * .8);
      if (stars > 0.) { vec3 g = floor(v * 210.); float t = h(g); c += vec3(.8, .88, 1.) * step(.9982, t) * smoothstep(.1, .5, y) * (1. - k) * (.35 + .65 * fract(t * 931.)) * stars; } }
    return c; }`;
const skyU = { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, dir: { value: v3(0, 1, 0) }, disc: { value: 0 }, stars: { value: 0 }, cloud: { value: 0 }, time: U.time };
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }',
  fragmentShader: `varying vec3 d; ${SKY}\n void main(){ gl_FragColor = vec4(skyAt(normalize(d), 1.), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` });
const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), skyMat); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
const seaMat = new THREE.ShaderMaterial({ uniforms: { ...skyU, deep: { value: new THREE.Color('#0d4a63') }, shallow: { value: new THREE.Color('#4fb3b0') } },
  vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `varying vec3 w; uniform vec3 deep, shallow; ${SKY}
  float wave(vec2 p){ float t = time; p += vec2(n(vec3(p * .12, t * .1)) * 3.); return sin(p.y * .42 + t * .9 + sin(p.x * .11) * 1.6) * .5 + (n(vec3(p * vec2(.35, .8), t * .5)) - .5) * 1.3 + (n(vec3(p * vec2(1.1, 2.3), t * .9)) - .5) * .5 + (n(vec3(p * vec2(3.3, 5.), t * 1.6)) - .5) * .2; }
  void main(){ vec3 v = normalize(w - cameraPosition); float d = length(w.xz - cameraPosition.xz), e = .12 + d * .004, a = wave(w.xz), k = .16 / (1. + d * .012); vec3 N = normalize(vec3((a - wave(w.xz + vec2(e, 0.))) / e * k, 1., (a - wave(w.xz + vec2(0., e))) / e * k));
    vec3 r = reflect(v, N); r.y = abs(r.y); float f = .02 + .98 * pow(clamp(1. - dot(-v, N), 0., 1.), 5.); f = min(f, .78); float shore = -w.z - 27. + sin(w.x * .13) * 2.2 + sin(w.x * .041 + 1.) * 3.;
    vec3 water = mix(shallow, deep, smoothstep(0., 34., shore)) * (skyU_light()) ; vec3 c = mix(water, skyAt(normalize(r), 0.), f); float g = pow(max(dot(normalize(r + vec3(0., .02, 0.)), dir), 0.), 340.); c += sun * g * 14.;
    float run = shore - 2.2 * sin(time * .45 + w.x * .05), foam = smoothstep(2.4, 0., abs(run - .8)) + smoothstep(1.6, 0., abs(fract(shore / 13. - time * .035) * 13. - 1.)) * smoothstep(40., 4., shore) * .7; foam *= smoothstep(.35, .7, n(vec3(w.xz * vec2(.7, 1.6), time * .4)) + .18); c = mix(c, (low * .55 + sun * .35), clamp(foam, 0., 1.) * .85); float edge = smoothstep(-1.4, .6, run);
    gl_FragColor = vec4(c, edge);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`.replace('(skyU_light())', '(low * .45 + top * .35 + sun * .12)'), transparent: true });
const sea = new THREE.Mesh(new THREE.PlaneGeometry(700, 330, 1, 1), seaMat); sea.rotation.x = -PI / 2; sea.position.set(0, -.62, -185); scene.add(sea);

// ---- the arenas
const glowT = glowTexture(); let venue = null, joy = 0, board = null, cube = null; const venues = {}, cones = [];
const pmrem = new THREE.PMREMGenerator(renderer), eyeRT = new THREE.WebGLCubeRenderTarget(512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), eye = new THREE.CubeCamera(.3, 400, eyeRT); eye.position.set(0, 2, 0); scene.add(eye);
export const venueName = () => venue?.id;
const inst = (g, mat, list, f) => { const o = new THREE.InstancedMesh(g, mat, list.length), m = new THREE.Object3D(); list.forEach((p, i) => { f(m, p); m.updateMatrix(); o.setMatrixAt(i, m.matrix); }); o.frustumCulled = false; return o; };
const attr = (g, name, list, from, n = 3) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(p => p.slice(from, from + n))), n));
const linear = a => { const c = new THREE.Color(); return a.map(p => { c.setRGB(p[0], p[1], p[2], THREE.SRGBColorSpace); return [c.r, c.g, c.b]; }).flat(); };
const signs = m => { m.onBeforeCompile = s => { Object.assign(s.uniforms, { strip: { value: board }, cube: { value: cube.t }, time: U.time }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vN = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP, vN; uniform sampler2D strip, cube; uniform float time;').replace('#include <map_fragment>', `
    float across = vN.z > .5 ? vP.x : vN.z < -.5 ? -vP.x : vN.x > .5 ? -vP.z : vP.z; if (vP.y > 9.7) { diffuseColor.rgb = texture2D(cube, vec2(across / 4.1 + .5, (vP.y - 10.05) / 1.7)).rgb * 1.5; } else { float y0 = vP.y > 3. ? 5.95 : .14, hh = vP.y > 3. ? .5 : .62; diffuseColor.rgb = texture2D(strip, vec2(across / 8. + time * .02, (vP.y - y0) / hh)).rgb * 1.6; diffuseColor.rgb *= .82 + .18 * step(.25, fract(vP.y * 40.)); }`); }; return m; };
export async function setVenue(id) {
  const spec = Venues.get(id), pack = await model('world_' + id), lib = await model('props'), fan = spec.crowd ? await sculpted('crowd') : null, look = LIGHT[id]; U.fill.value = look.fill; U.roof.value = film.grade.roof = spec.indoor ? 1 : 0;
  if (venue) venue.group.visible = false; let v = venues[id];
  if (!v) {
    v = venues[id] = { id, spec, look, group: new THREE.Group() }; scene.add(v.group); board ||= boardTexture(); cube ||= cubeTexture(); const f = pack.floor; if (spec.indoor) v.hall = [f.w / 2, f.d / 2];
    v.floorMap = texture('floor_' + id, false, true); const map = { map: v.floorMap, range: f.light, w: f.w, d: f.d };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(f.w, f.d).rotateX(-PI / 2), lit(f.texture, { ...map, color: rgb(spec.floor) })); ground.position.y = -.03; ground.receiveShadow = true; v.group.add(ground); if (id === 'club' || id === 'arena') { ground.material.roughness = .42; }
    v.turf = lit('concrete', { ...map, color: rgb(spec.turf).lerp(new THREE.Color('#4d5a66'), .2).multiplyScalar(1.0), turf: 'turf', k: 1 }); v.line = lit('concrete', { ...map, color: '#fff', turf: 'line', k: 1 }); for (const m of [v.turf, v.line]) { m.u.colorTex.value = texture('turf_c', true); m.u.bumpTex.value = texture('turf_n'); m.u.bumpK.value = .75; m.roughness = .9; }
    const mats = {}, glowMat = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1, 1, 1).multiplyScalar(look.glow) });
    for (const p of pack.meshes) {
      const k = p.material; let m = mats[k];
      if (!m) { if (k === 'glow') m = glowMat; else if (k === 'board') m = signs(new THREE.MeshBasicMaterial()); else if (k === 'city') m = cityMat(); else m = lit(k); mats[k] = m; }
      const o = new THREE.Mesh(p.geometry, m); o.receiveShadow = !['glow', 'board', 'city'].includes(k); o.castShadow = id === 'sunset' && ['metal', 'wood', 'plaster', 'gloss'].includes(k); v.group.add(o);
    }
    for (const name in pack.props) { if (name === 'speaker' && spec.indoor) continue; const list = pack.props[name];
      for (const p of lib.meshes.filter(m => m.name === name)) {
        const g = p.geometry.clone(), c = linear(list.map(q => q.slice(5, 8))); g.setAttribute('dye', g.attributes.color); g.deleteAttribute('color'); g.setAttribute('tint', new THREE.InstancedBufferAttribute(new Float32Array(c), 3)); attr(g, 'lightUp', list, 8); attr(g, 'lightSide', list, 11);
        let m; if (p.material === 'glow') { m = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, .93, .8).multiplyScalar(look.glow * 1.6) }); } else m = lit(p.material, { inst: true, sway: { palm: 'palm', plant: 'plant', shrub: 'plant', umbrella: 'plant' }[name] });
        const o = inst(g, m, list, (m, q) => { m.position.set(q[0], q[1], q[2]); m.rotation.y = q[3] * PI / 180; m.scale.setScalar(q[4]); }); o.receiveShadow = p.material !== 'glow'; o.castShadow = name !== 'seat' && name !== 'boat' && (id === 'sunset' || !['pendant', 'spot', 'speaker', 'cable', 'mast'].includes(name)); o.what = name; v.group.add(o);
      } }
    if (fan) seatCrowd(v, fan, pack.crowd);
    const lamps = []; for (const p of pack.props.mast || []) { const a = p[3] * PI / 180; lamps.push([p[0] + Math.cos(a) * .9 * p[4], 6.36 * p[4], p[2] - Math.sin(a) * .9 * p[4], 2.6]); }
    for (const l of lamps) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, color: '#ffe2b0', transparent: true, opacity: id === 'sunset' ? .25 : .5, depthWrite: false, blending: THREE.AdditiveBlending })); s.position.set(l[0], l[1], l[2]); s.scale.setScalar(l[3]); v.group.add(s); if (id === 'rooftop') cone(v, l, [l[0] * -.1, 0, l[2] * .7], 4.6, '#ffdcae', .05); }
    for (const p of pack.props.spot || []) cone(v, [p[0], 9.0, p[2]], [p[0] * .1, 0, p[2] * .55], 2.1, '#cfe0ff', .06, true);
    if (id === 'club') for (const x of [-12.2, 12.2]) for (let i = -3; i < 3; i++) cone(v, [x, 8.9, i * 3.9 + 1.95], [x * .82, 0, i * 3.9 + 1.2], 2.0, '#fff3dc', .035, false, 1.5);
    v.dust = dust(id); v.group.add(v.dust); v.probe = pack.probe;
  }
  venue = v; v.group.visible = true; for (const o of turfs) { o.material = o.what === 'turf' ? v.turf : v.line; o.receiveShadow = true; }
  const d = v3(...spec.sunAt).normalize(); sun.color.set(look.color); sun.intensity = look.key; sun.position.copy(d).multiplyScalar(id === 'sunset' ? 60 : 30); Object.assign(sun.shadow.camera, { left: -look.box, right: look.box, top: look.box, bottom: -look.box, near: 1, far: id === 'sunset' ? 130 : 60 }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.radius = id === 'sunset' ? 2 : 5;
  skyU.top.value.set(look.sky[0]); skyU.low.value.set(look.sky[1]); skyU.sun.value.set(look.color); skyU.dir.value.copy(id === 'rooftop' ? v3(-.8, .05, -1).normalize() : d); skyU.stars.value = id === 'rooftop' ? 1 : 0; skyU.cloud.value = id === 'sunset' ? 1 : id === 'rooftop' ? .55 : 0; sea.visible = !!spec.sea; U.wind.value = spec.indoor ? 0 : 1;
  scene.fog = id === 'rooftop' ? new THREE.FogExp2('#5a3a66', .0042) : id === 'sunset' ? new THREE.FogExp2('#f0a277', .0016) : id === 'arena' ? new THREE.FogExp2('#0b1430', .006) : null;
  frame.color.copy(rgb(spec.frame)).multiplyScalar(1.15); fence.map?.dispose(); fence.map = wires('#' + rgb(spec.frame).lerp(new THREE.Color('#8fa0b4'), .35).getHexString(), 5); fence.needsUpdate = true;
  Object.assign(film.grade, { exposure: look.exposure, tint: look.tint, low: look.low, sat: look.sat, bloom: look.bloom, cut: look.cut, sun: id === 'sunset' ? d.clone() : null, shaft: look.shaft || '#000', shaftK: look.shaftK || 0 }); quality(wanted);
  // what the glass and the metal mirror: this very arena, photographed from the middle of the court
  skyU.disc.value = 0; scene.environment = null; const people = scene.children.filter(o => o.isPerson && o.visible); people.forEach(o => { o.visible = false; }); court.children.forEach(o => { o.visible = o.material !== glass; }); sun.shadow.needsUpdate = true; const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; if (id === 'sunset') skyU.disc.value = .55; eye.update(renderer, scene); v.env ||= pmrem.fromCubemap(eyeRT.texture); renderer.toneMapping = tm; court.children.forEach(o => { o.visible = true; }); people.forEach(o => { o.visible = true; });
  skyU.disc.value = id === 'sunset' ? 1 : id === 'rooftop' ? .12 : 0; scene.environment = v.env.texture; scene.environmentIntensity = 1; const g = glass.uniforms; g.room.value = eyeRT.texture; const half = { club: [19, 9, 17], sunset: [60, 40, 60], rooftop: [60, 40, 60], arena: [16, 12, 18] }[id]; g.lo.value.set(-half[0], 0, -half[2]); g.hi.value.set(...half); const pr = v.probe.side; g.bright.value = clamp((pr[0] + pr[1] + pr[2]) / 3 * 1.6, .28, 1.1); g.sharp.value = 1.2;
}
function cityMat() { const m = new THREE.MeshStandardMaterial({ map: texture('facade_c', true), vertexColors: true, roughness: .35, metalness: .1, emissive: '#fff', emissiveMap: texture('facade_e', true), emissiveIntensity: 1.5 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n irradiance = vec3(.5, .34, .5) * (1.2 + .8 * normal.y); iblIrradiance = vec3(0.); radiance *= .5;'); }; return m; }
// light you can see in the air: soft cones under the lamps. On a cone's lower rim, smoothed edges read y a hair below zero, and a power of a
// negative number is not a number: iPads drew every rim as a dotted white wire in an arc. So the rim is cut away and y never goes below zero
const coneMat = (color, k) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false, uniforms: { color: { value: new THREE.Color(color) }, k: { value: k }, time: U.time, hall: { value: new THREE.Vector2(99, 99) } }, vertexShader: 'varying vec3 n, v; varying float y; varying vec3 w; void main(){ y = uv.y; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; n = normalize(mat3(modelMatrix) * normal); v = normalize(cameraPosition - w); gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: `varying vec3 n, v, w; varying float y; uniform vec3 color; uniform vec2 hall; uniform float k, time; ${NOISE}\n void main(){ if (y < .002) discard; float f = min(abs(dot(normalize(n), normalize(v))), 1.); f = f * f * (3. - 2. * f); float a = f * pow(max(y, 0.), 1.6) * k * (.6 + .8 * n(w * .9 + vec3(time * .12, -time * .05, 0.))) * smoothstep(0., 3., distance(w, cameraPosition)); { vec2 e = hall - abs(w.xz); a *= smoothstep(.2, 4., e.x) * smoothstep(.2, 4., e.y); } gl_FragColor = vec4(color * clamp(a, 0., 4.), 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`.replace('float n(vec3 x)', 'float nz(vec3 x)').replaceAll('n(p); p', 'nz(p); p').replace('* n(w', '* nz(w') });
function cone(v, from, to, r, color, k, moves, top = .16) { const a = v3(...from), b = v3(...to), h = a.distanceTo(b), g = new THREE.CylinderGeometry(top, r, h, 56, 1, true).translate(0, -h / 2, 0), o = new THREE.Mesh(g, coneMat(color, k)); o.position.copy(a); o.quaternion.setFromUnitVectors(v3(0, -1, 0), b.clone().sub(a).normalize()); o.renderOrder = 7; o.isCone = true; if (v.hall) o.material.uniforms.hall.value.set(...v.hall); // a beam fades before it meets a wall, with no hard curve on it
  v.group.add(o); if (moves) { o.home = o.quaternion.clone(); o.beat = cones.length; o.base = k; cones.push(o); } }
function dust(id) { const n = { club: 260, sunset: 130, rooftop: 160, arena: 320 }[id], g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = (rnd() - .5) * 22; a[i * 3 + 1] = rnd() * 7; a[i * 3 + 2] = (rnd() - .5) * 26; } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: U.time, color: { value: new THREE.Color(LIGHT[id].color) }, k: { value: { club: .3, sunset: .5, rooftop: .3, arena: .32 }[id] } }, vertexShader: 'uniform float time; varying float a; void main(){ vec3 p = position; p.x += sin(time * .13 + p.z * 3.) * .9; p.y = mod(p.y + time * .04 + sin(time * .2 + p.x) * .2, 7.); p.z += cos(time * .11 + p.x * 2.) * .8; vec4 q = viewMatrix * vec4(p, 1.); float d = -q.z; a = smoothstep(.8, 2.5, d) * smoothstep(16., 6., d) * (.4 + .6 * sin(time * .9 + position.x * 40.)); gl_PointSize = clamp(16. / d, 1., 7.); gl_Position = projectionMatrix * q; }', fragmentShader: 'uniform vec3 color; uniform float k; varying float a; void main(){ vec2 q = gl_PointCoord - .5; float s = smoothstep(.5, .1, length(q)); gl_FragColor = vec4(color * s * max(a, 0.) * k, 1.);\n#include <colorspace_fragment>\n}' }); const o = new THREE.Points(g, m); o.frustumCulled = false; o.isDust = true; return o; }
let sr = 77; const rnd = () => (sr = sr * 48271 % 2147483647) / 2147483647;
function boardTexture() { return paint(1024, 80, (g, w, h) => { g.fillStyle = '#0a1732'; g.fillRect(0, 0, w, h); g.fillStyle = '#e4572e'; for (const x of [8, 520]) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 40, 0); g.lineTo(x + 76, 0); g.lineTo(x + 36, h); g.fill(); } g.fillStyle = '#f6efe2'; g.font = '800 54px "Barlow Condensed",Barlow,sans-serif'; g.textBaseline = 'middle'; g.fillText('FOUR WALLS PADEL', 104, 43, 380); g.fillText('READ THE GLASS', 616, 43, 370); }, true); }
function cubeTexture() { const c = document.createElement('canvas'); c.width = 512; c.height = 212; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const o = { c, t, key: '' }; paintCube(o, [['FOUR WALLS', ''], ['PADEL', '']]); return o; }
function paintCube(o, rows, word) { const g = o.c.getContext('2d'), w = 512, h = 212; g.fillStyle = '#071229'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; if (word) { g.fillStyle = '#e4572e'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '800 92px "Barlow Condensed",Barlow,sans-serif'; g.fillText(word, w / 2, h / 2 + 4, w - 40); } else rows.forEach((r, i) => { const y = 56 + i * 100; g.fillStyle = i ? '#e4572e' : '#1c8cc7'; g.fillRect(18, y - 38, 12, 76); g.textAlign = 'left'; g.fillStyle = '#fff'; g.font = '700 50px "Barlow Condensed",Barlow,sans-serif'; g.fillText(r[0], 48, y + 2, r[1] === '' ? 440 : 230); g.textAlign = 'right'; g.fillStyle = '#d8ff3e'; g.font = '800 66px "Barlow Condensed",Barlow,sans-serif'; g.fillText(r[1], w - 26, y + 2, 210); }); o.t.needsUpdate = true; }
export function scoreCube(rows, word) { if (!cube || venue?.id !== 'arena') return; const k = JSON.stringify([rows, word]); if (k !== cube.key) { cube.key = k; paintCube(cube, rows, word); } }
// the crowd moves inside the graphics chip: breathing, leaning, and jumping up when a point deserves it
function seatCrowd(v, fan, list) {
  const skins = ['#f0c4a0', '#d9a07a', '#a86f4c', '#7a4a30', '#e8b48c'], hairs = ['#2a1a12', '#5a3822', '#b98a4a', '#15110f', '#7a3a22', '#c9c3bb'], pants = ['#23304a', '#3b3f4a', '#5a6b86', '#2e2a33', '#77705f'], col = a => new THREE.InstancedBufferAttribute(new Float32Array(a.flatMap(c => [c.r, c.g, c.b])), 3);
  fan.parts.forEach((p, ni) => { const mine = list.map((q, i) => ({ p: q, i })).filter(q => (q.i * 7 + (q.i / 5 | 0)) % 7 % 3 === ni); if (!mine.length) return;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.nor, 3, true)); g.setAttribute('who', new THREE.BufferAttribute(p.info, 4)); g.setIndex(new THREE.BufferAttribute(p.index, 1)); g.setAttribute('dye', new THREE.BufferAttribute(new Float32Array(p.n * 4).fill(1), 4));
    g.setAttribute('tint', col(mine.map(({ p: q }) => rgb(q.slice(5, 8))))); g.setAttribute('skin', col(mine.map(({ i }) => new THREE.Color(skins[i * 7 % 5])))); g.setAttribute('hair', col(mine.map(({ i }) => new THREE.Color(hairs[i * 5 % 6])))); g.setAttribute('pants', col(mine.map(({ i }) => new THREE.Color(pants[(i * 3 + (i / 7 | 0)) % 5]))));
    attr(g, 'lightUp', mine.map(m => m.p), 8); attr(g, 'lightSide', mine.map(m => m.p), 11); g.setAttribute('beat', new THREE.InstancedBufferAttribute(new Float32Array(mine.flatMap(({ i }) => [i * 2.399 % 6.283, (i * .618) % 1])), 2));
    const m = lit('plain', { inst: true }), was = m.onBeforeCompile, key = m.customProgramCacheKey, sit = ni !== 2, hip = sit ? '.46' : '.9'; m.side = THREE.FrontSide; m.customProgramCacheKey = () => key() + 'crowd' + sit;
    m.onBeforeCompile = s => { was(s); s.vertexShader = s.vertexShader.replace('varying vec3 vPlace', 'attribute vec2 beat; attribute vec4 who; attribute vec3 skin, hair, pants; uniform float joy;\nvarying vec3 vPlace')
      .replace('vDye = mix(dye.rgb, dye.rgb * tint, dye.a);', 'vDye = (who.x < .5 ? skin : who.x < 1.5 ? tint : who.x < 2.5 ? pants : who.x < 3.5 ? hair : vec3(.75)) * (who.x < .5 ? .82 + .18 * who.y / 255. : .6 + .4 * who.y / 255.) * 1.25;')
      .replace('vPlace = position;', `vPlace = position; { vec3 fw = normalize(mat3(instanceMatrix) * normalize(normal + vec3(0., .2, -.5))); vLit = mix(vLit, lightUp, .45 + .3 * clamp(dot(fw, normalize(mat3(instanceMatrix) * vec3(0., .5, -1.))), 0., 1.)) + vec3(.20, .195, .21) * (.7 + .3 * dot(fw, normalize(mat3(instanceMatrix) * vec3(0., .4, -1.)))); } { float up = smoothstep(.25, .6, joy * (.55 + beat.y * .75)), body = smoothstep(${hip}, ${hip} + .35, position.y), arm = who.z / 255., clap = sin(time * 13. + beat.x);
        transformed.x += sin(time * (.5 + beat.y * .4) + beat.x) * .03 * body; transformed.z += sin(time * .37 + beat.x * 2.) * .035 * body; float hop = up * .16 * abs(sin(time * 6.5 + beat.x));
        ${sit ? 'float knee = smoothstep(.14, .3, -position.z) * step(position.y, .60) * (1. - arm); transformed.y += up * .42 * smoothstep(.05, .4, position.y) * (1. - knee * .75); transformed.z = mix(transformed.z, transformed.z * .32, up * step(position.y, .62) * (1. - arm));' : ''} transformed.y += hop;
        if (arm > .5) { vec3 sh = vec3(sign(position.x) * .19, ${hip} + .43, 0.), d = position - sh; float r = length(d); vec3 high = sh + vec3(sign(position.x) * (.10 + .05 * clap) * r / .4, r * .95, -.1 * r) ; vec3 now = mix(position, high, up * step(.3, beat.y + .3)); transformed += now - position; transformed.x *= 1. + .12 * clap * up * r; } }`); };
    const o = inst(g, m, mine, (m, { p: q }) => { m.position.set(q[0], q[1], q[2]); m.rotation.y = q[3] * PI / 180; m.scale.setScalar(.92 + (q[4] - .95) * .7); }); v.group.add(o);
  });
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion();
export function cheer(power) { joy = Math.max(joy, power); }
export let pixels = 1; let wanted = 'high';
// high: everything. medium: fewer pixels, lighter film. low: straight to the screen, still with the baked light
export function quality(q) {
  wanted = q; const n = { high: 2, medium: 1, low: 0 }[q], dpr = devicePixelRatio || 1; pixels = Math.min(dpr, [1, 1.25, 1.75][n]); renderer.setPixelRatio(pixels); film.setLevel(renderer, n);
  const s = [1024, 1536, 2048][n]; if (sun.shadow.mapSize.x !== s) { sun.shadow.mapSize.set(s, s); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  if (venue) venue.group.traverse(o => { if (o.isCone || o.isDust) o.visible = n > 0; });
}
// auto begins high on computers and medium on touch screens, then steps down by itself if this device cannot keep up
let chosen = ''; export function setQuality(s) { if (s === chosen) return; chosen = s; quality(s === 'auto' ? (matchMedia('(pointer: coarse)').matches ? 'medium' : 'high') : s); }
export function ease() { if (chosen === 'auto' && wanted !== 'low') { quality(wanted === 'high' ? 'medium' : 'low'); return true; } return false; }
export function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }

// ---- ball, trail and marks
export const ballMat = new THREE.MeshStandardMaterial({ color: '#d8ff3e', emissive: '#a9cf22', emissiveIntensity: .55, roughness: .9 }), seam = std('#f7fae8');
export const ball = new THREE.Group(); scene.add(ball);
export async function buildBall() { for (const p of (await model('ball')).meshes) { const o = new THREE.Mesh(p.geometry, p.material === 'felt' ? ballMat : seam); o.scale.setScalar(Config.Ball.visualScale); o.castShadow = true; ball.add(o); } }
const flat = (inner, r, color, opacity, y = .014) => { const o = new THREE.Mesh(inner ? new THREE.RingGeometry(inner, r, 48) : new THREE.CircleGeometry(r, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = y; o.visible = false; o.renderOrder = 1; scene.add(o); return o; };
export const marks = { shadow: flat(0, .085, '#03070c', .5, .012), stand: flat(.3, .37, '#d8ff3e', .95), stand2: flat(.97, 1, '#fff', .8), aim: flat(.24, .32, '#ff7a4d', .95), aimDot: flat(0, .07, '#ff7a4d', .95), ghost: flat(.33, .42, '#fff', .95), target: flat(0, 1, '#d8ff3e', .16, .009) };
export const zones = [0, 1].map(() => { const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#d8ff3e', transparent: true, opacity: .17, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.position.y = .009; o.visible = false; scene.add(o); return o; });
const N = 22, path = [], TRAILS = { classic: ['#f4ffb0', 0], sea: ['#59d3ff', 0], ember: ['#ff8a3d', 0], ribbon: ['#ff6fb0', 0], stars: ['#ffe27a', 1] };
const trail = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); trail.frustumCulled = false; trail.renderOrder = 5; scene.add(trail);
trail.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); trail.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); trail.geometry.setIndex([...Array(N - 1).keys()].flatMap(i => [i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2]));
let trailColor = new THREE.Color('#f4ffb0'), sparkle = 0; export function setTrail(id) { const t = TRAILS[id] || TRAILS.classic; trailColor = new THREE.Color(t[0]); sparkle = t[1]; }
export function cutTrail() { path.length = 0; }
export function drawBall(at, spin, dt, hidden) {
  ball.visible = !!at && !hidden; marks.shadow.visible = ball.visible && Math.abs(at?.x) < 17; trail.visible = ball.visible;
  if (!ball.visible) { path.length = 0; return; }
  if (path.length && path[path.length - 1].distanceTo(at) > 2.5) path.length = 0;
  ball.position.copy(at); const w = spin.length(); if (w > .1) ball.quaternion.premultiply(Q.setFromAxisAngle(spin.clone().divideScalar(w), Math.min(w, 60) * dt));
  marks.shadow.position.set(at.x, .012, at.z); marks.shadow.material.opacity = clamp(.62 - at.y * .1, .16, .6); marks.shadow.scale.setScalar(1 + at.y * .12);
  if (!path.length || path[path.length - 1].distanceTo(at) > .04) path.push(at.clone()); while (path.length > N) path.shift();
  const p = trail.geometry.attributes.position, c = trail.geometry.attributes.color, n = path.length;
  for (let i = 0; i < N; i++) { const a = path[Math.min(i, n - 1)], b = path[Math.min(i + 1, n - 1)], d = b.clone().sub(a), k = i < n ? i / Math.max(1, n - 1) : 0, s = d.cross(camera.position.clone().sub(a)).normalize().multiplyScalar(.045 * k * Math.min(1, camera.position.distanceTo(a) / 3.2)); p.setXYZ(i * 2, a.x + s.x, a.y + s.y, a.z + s.z); p.setXYZ(i * 2 + 1, a.x - s.x, a.y - s.y, a.z - s.z); const f = k * k * .5; for (const j of [0, 1]) c.setXYZ(i * 2 + j, trailColor.r * f, trailColor.g * f, trailColor.b * f); }
  p.needsUpdate = c.needsUpdate = true;
  if (sparkle && Math.random() < .5) puff(at, trailColor, 1, .3, .02);
}

// ---- effects: rings on the glass, sand from the turf, a flash at contact. A fixed pool, nothing is created while playing
const rings = [...Array(8)].map(() => { const o = new THREE.Mesh(new THREE.RingGeometry(.82, 1, 40), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false, side: THREE.DoubleSide })); o.visible = false; o.life = 0; o.renderOrder = 6; scene.add(o); return o; });
const bits = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: '#fff' }), 90); bits.frustumCulled = false; scene.add(bits); const bit = [...Array(90)].map(() => ({ life: 0, p: v3(), v: v3(), s: 0 })); let nextRing = 0, nextBit = 0;
export function ringAt(p, normal, color, size, life = .45) { const o = rings[nextRing = (nextRing + 1) % rings.length]; o.position.copy(p).addScaledVector(normal, .02); o.lookAt(p.clone().add(normal)); o.material.color.set(color); o.size = size; o.life = o.span = life; o.visible = true; }
export function puff(p, color, count, speed, size = .016) { for (let i = 0; i < count; i++) { const b = bit[nextBit = (nextBit + 1) % bit.length], a = Math.random() * 6.3; b.p.copy(p); b.v.set(Math.cos(a) * speed * Math.random(), speed * (.4 + Math.random() * .9), Math.sin(a) * speed * Math.random()); b.life = .5; b.s = size * (.5 + Math.random()); bits.setColorAt(nextBit, new THREE.Color(color)); } if (bits.instanceColor) bits.instanceColor.needsUpdate = true; }
export function drawWorld(dt, t) {
  U.time.value = t; U.joy.value += ((joy > 0 ? joy : 0) - U.joy.value) * Math.min(1, dt * 6); joy = Math.max(0, joy - dt * .4); sky.position.copy(camera.position);
  if (venue?.id === 'arena') for (const o of cones) { const j = U.joy.value, a = t * (.25 + j * 2.2) + o.beat * .9; o.quaternion.copy(o.home).multiply(Q.setFromEuler(new THREE.Euler(Math.sin(a) * (.05 + j * .3), 0, Math.cos(a * .8) * (.05 + j * .3)))); o.material.uniforms.k.value = o.base * (1 + j * 1.6); }
  for (const o of rings) if (o.life > 0) { o.life -= dt; const k = 1 - o.life / o.span; o.scale.setScalar(o.size * (.25 + .75 * Math.sqrt(k))); o.material.opacity = .85 * (1 - k); o.visible = o.life > 0; }
  bit.forEach((b, i) => { b.life -= dt; if (b.life > 0) { b.v.y -= 5 * dt; b.p.addScaledVector(b.v, dt); if (b.p.y < .01) b.p.y = .01; M.makeScale(b.s, b.s, b.s).setPosition(b.p); } else M.makeScale(0, 0, 0); bits.setMatrixAt(i, M); }); bits.instanceMatrix.needsUpdate = true;
}
