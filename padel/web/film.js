// The film look: the picture is drawn in high dynamic range first, then gets soft contact shadows, glow, light shafts, focus and a
// colour grade per arena. Written by hand, no library. Level 0 skips all of it and draws straight to the screen.
import { THREE } from './assets.js';
const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(tri), stage = new THREE.Scene(); quad.frustumCulled = false; stage.add(quad);
const VERT = 'varying vec2 u; void main(){ u = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }', v2 = () => new THREE.Vector2();
const pass = (uniforms, code, more = {}) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), vertexShader: VERT, fragmentShader: 'varying vec2 u;\n' + code, depthTest: false, depthWrite: false, toneMapped: false, ...more });
const DEPTH = 'uniform float near, far; float lin(float d){ float z = d * 2. - 1.; return 2. * near * far / (far + near - z * (far - near)); }\n';
// contact shadows: how much of the space in front of a point is filled by things close by
const aoMat = pass({ depth: null, near: .04, far: 420, px: v2(), k: v2(), up: new THREE.Vector4(), roof: 0 }, `uniform sampler2D depth; uniform vec2 px, k; uniform vec4 up; uniform float roof; ${DEPTH}
  vec3 at(vec2 p){ float z = lin(texture2D(depth, p).x); return vec3((p * 2. - 1.) * k * z, -z); }
  void main(){ vec3 p = at(u); if (-p.z > 60.) { gl_FragColor = vec4(1., -p.z, 0., 1.); return; }
    vec3 r = at(u + vec2(px.x, 0.)), l = at(u - vec2(px.x, 0.)), t = at(u + vec2(0., px.y)), b = at(u - vec2(0., px.y));
    vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l, dy = abs(t.z - p.z) < abs(p.z - b.z) ? t - p : p - b, n = normalize(cross(dx, dy));
    float R = .42, s = R / (k.y * -p.z) * .5, a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, o = 0.; s = min(s, .22);
    for (int i = 0; i < 9; i++) { float f = (float(i) + .5) / 9., w = a + float(i) * 2.399963; vec3 q = at(u + vec2(cos(w) * k.y / k.x, sin(w)) * s * f) - p; float d = dot(q, q); o += max(0., dot(q, n) - .012 * -p.z * .25 - .006) / (d + .02) * max(0., 1. - d / (R * R)); }
    o *= 1. - roof * smoothstep(4.4, 5.6, dot(up.xyz, p) + up.w); // under a roof: no shade from the lamp rig, it would show as dark wire on top of the light beams
    gl_FragColor = vec4(clamp(1. - o * .23, 0., 1.), -p.z, 0., 1.); }`);
const blurMat = pass({ map: null, dir: v2() }, `uniform sampler2D map; uniform vec2 dir; void main(){ vec4 c = texture2D(map, u); float s = c.x, w = 1.; for (int i = 1; i <= 3; i++) for (int j = -1; j <= 1; j += 2) { vec4 q = texture2D(map, u + dir * float(i * j)); float k = exp(-abs(q.y - c.y) * 5. / (c.y * .1 + .2)) * (1. - float(i) * .2); s += q.x * k; w += k; } gl_FragColor = vec4(s / w, c.y, 0., 1.); }`);
// glow: bright light spreads over five ever smaller pictures and is added back
const downMat = pass({ map: null, px: v2(), first: 0, cut: 1 }, `uniform sampler2D map; uniform vec2 px; uniform float first, cut; vec3 g(vec2 o){ vec3 c = min(max(texture2D(map, u + px * o).rgb, vec3(0.)), vec3(24.)); return first > .5 ? c / (1. + max(c.r, max(c.g, c.b)) * .25) : c; }
  void main(){ vec3 c = g(vec2(0.)) * .25 + (g(vec2(-1.,-1.)) + g(vec2(1.,-1.)) + g(vec2(-1.,1.)) + g(vec2(1.,1.))) * .125 + (g(vec2(-2.,0.)) + g(vec2(2.,0.)) + g(vec2(0.,-2.)) + g(vec2(0.,2.))) * .0625; if (first > .5) { float b = max(c.r, max(c.g, c.b)); c *= smoothstep(cut, cut * 2.2, b); } gl_FragColor = vec4(c, 1.); }`);
const upMat = pass({ map: null, px: v2(), k: 1 }, `uniform sampler2D map; uniform vec2 px; uniform float k; void main(){ vec3 c = texture2D(map, u).rgb * 4.; c += (texture2D(map, u + px * vec2(-1., 0.)).rgb + texture2D(map, u + px * vec2(1., 0.)).rgb + texture2D(map, u + px * vec2(0., -1.)).rgb + texture2D(map, u + px * vec2(0., 1.)).rgb) * 2.; c += texture2D(map, u + px).rgb + texture2D(map, u - px).rgb + texture2D(map, u + px * vec2(-1., 1.)).rgb + texture2D(map, u + px * vec2(1., -1.)).rgb; gl_FragColor = vec4(c / 16. * k, 1.); }`, { blending: THREE.AdditiveBlending, transparent: true });
// focus for the film shots: points out of focus open into discs
const dofMat = pass({ map: null, depth: null, near: .04, far: 420, px: v2(), focus: 8, open: 0 }, `uniform sampler2D map, depth; uniform vec2 px; uniform float focus, open; ${DEPTH}
  float coc(vec2 p){ float z = lin(texture2D(depth, p).x); return clamp(abs(z - focus) / z * open, 0., 14.); }
  void main(){ float me = coc(u), z0 = lin(texture2D(depth, u).x); vec3 c = texture2D(map, u).rgb; float w = 1.; float big = max(me, min(open * .5, 8.));
    for (int i = 0; i < 28; i++) { float r = sqrt((float(i) + .5) / 28.) * big, a = float(i) * 2.399963; vec2 q = u + vec2(cos(a), sin(a)) * r * px; float s = coc(q), z = lin(texture2D(depth, q).x); if (z > z0) s = min(s, me * 1.5); float k = smoothstep(r - 1., r + 1., s + .3); c += min(texture2D(map, q).rgb, vec3(12.)) * k; w += k; } gl_FragColor = vec4(c / w, 1.); }`);
const endMat = pass({ map: null, ao: null, bloom: null, depth: null, near: .04, far: 420, aoK: 1, bloomK: .1, exposure: 1, tint: new THREE.Vector3(1, 1, 1), low: new THREE.Vector3(), sat: 1, contrast: 1, vig: .3, grain: .02, time: 0, sun: new THREE.Vector4(), shaft: new THREE.Color(), bars: 0, fade: 0, px: v2() }, `uniform sampler2D map, ao, bloom, depth; uniform float aoK, bloomK, exposure, sat, contrast, vig, grain, time, bars, fade; uniform vec3 tint, low, shaft; uniform vec4 sun; uniform vec2 px; ${DEPTH}
  vec3 aces(vec3 v){ mat3 a = mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), b = mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); v = a * v; v = (v * (v + .0245786) - .000090537) / (v * (.983729 * v + .4329510) + .238081); return clamp(b * v, 0., 1.); }
  float r(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
  void main(){ vec3 c = texture2D(map, u).rgb; float o = texture2D(ao, u).x; c *= mix(1., o, aoK); c += texture2D(bloom, u).rgb * bloomK;
    if (sun.w > 0.) { vec2 d = (sun.xy - u) / 18.; vec2 q = u + d * r(gl_FragCoord.xy) ; float s = 0.; for (int i = 0; i < 18; i++) { s += step(.99995, texture2D(depth, q).x) * (1. - float(i) / 24.); q += d; } vec2 e = (sun.xy - u) * vec2(px.y / px.x, 1.); c += shaft * s / 18. * sun.w * exp(-dot(e, e) * 2.2); }
    c *= exposure * tint; vec2 m = u - .5; c *= 1. - vig * smoothstep(.1, .62, dot(m, m) * 1.25); c = aces(c / .6);
    c = pow(max(c, vec3(0.)), vec3(1. / 2.2)); float g = dot(c, vec3(.25, .6, .15)); c = mix(vec3(g), c, sat); c = mix(c, c * c * (3. - 2. * c), contrast); c += low * (1. - g) * (1. - g); c += (r(gl_FragCoord.xy) - .5) * grain * (1.2 - g);
    c *= 1. - fade; if (abs(m.y) > .5 - bars) c = vec3(0.); gl_FragColor = vec4(c, 1.); }`);

export const grade = { exposure: 1, tint: [1, 1, 1], low: [0, 0, 0], sat: 1.06, contrast: .35, vig: .28, bloom: .1, cut: 1.1, ao: 1, sun: null, shaft: '#000', shaftK: 0, roof: 0 }; // set by the arena
export const shot = { open: 0, focus: 8, bars: 0, fade: 0 }; // set by the film shots
let level = 2, main = null, ao = [], bloom = [], dof = null, W = 0, H = 0; const P = new THREE.Vector3();
export const levelNow = () => level;
export function setLevel(renderer, n) { if (n === level && main) return; level = n; free(); }
function free() { for (const t of [main, dof, ...ao, ...bloom]) t?.dispose(); main?.depthTexture?.dispose(); main = dof = null; ao = []; bloom = []; }
function sizes(w, h) {
  if (main && W === w && H === h) return; free(); W = w; H = h; const T = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  main = T(w, h, { depthBuffer: true, samples: level > 1 ? 4 : 2 }); main.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); ao = [T(w / 2, h / 2), T(w / 2, h / 2)]; for (let i = 0, a = w / 2, b = h / 2; i < (level > 1 ? 6 : 5); i++, a /= 2, b /= 2) bloom.push(T(a, b));
}
const draw = (r, m, to) => { quad.material = m; r.setRenderTarget(to); r.render(stage, cam); };
export function render(r, scene, camera, t = 0) {
  if (!level) { r.toneMappingExposure = grade.exposure * 1.05; r.setRenderTarget(null); r.render(scene, camera); return; }
  const s = r.getDrawingBufferSize(v2()); sizes(s.x, s.y); r.setRenderTarget(main); r.render(scene, camera); const auto = r.autoClear, sh = r.shadowMap.autoUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false;
  const D = main.depthTexture, n = camera.near, f = camera.far; for (const m of [aoMat, dofMat, endMat]) { m.uniforms.depth.value = D; m.uniforms.near.value = n; m.uniforms.far.value = f; }
  const a = aoMat.uniforms, h = Math.tan(camera.fov * Math.PI / 360); a.k.value.set(h * camera.aspect, h); { const e = camera.matrixWorld.elements; a.up.value.set(e[1], e[5], e[9], e[13]); a.roof.value = grade.roof; } a.px.value.set(1 / ao[0].width, 1 / ao[0].height); draw(r, aoMat, ao[0]); const b = blurMat.uniforms; b.map.value = ao[0].texture; b.dir.value.set(1 / ao[0].width, 0); draw(r, blurMat, ao[1]); b.map.value = ao[1].texture; b.dir.value.set(0, 1 / ao[0].height); draw(r, blurMat, ao[0]);
  let from = main.texture; if (shot.open > .05) { dof ||= new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }); const d = dofMat.uniforms; d.map.value = from; d.focus.value = shot.focus; d.open.value = shot.open * H / 900; d.px.value.set(1 / W, 1 / H); draw(r, dofMat, dof); from = dof.texture; }
  const d = downMat.uniforms; d.cut.value = grade.cut; for (let i = 0; i < bloom.length; i++) { const src = i ? bloom[i - 1] : null; d.map.value = src ? src.texture : from; d.first.value = i ? 0 : 1; d.px.value.set(1 / (src ? src.width : W), 1 / (src ? src.height : H)); draw(r, downMat, bloom[i]); }
  const q = upMat.uniforms; for (let i = bloom.length - 1; i > 0; i--) { q.map.value = bloom[i].texture; q.k.value = 1.05; q.px.value.set(1 / bloom[i].width, 1 / bloom[i].height); draw(r, upMat, bloom[i - 1]); }
  const e = endMat.uniforms; e.map.value = from; e.ao.value = ao[0].texture; e.bloom.value = bloom[0].texture; e.aoK.value = grade.ao; e.bloomK.value = grade.bloom; e.exposure.value = grade.exposure; e.tint.value.set(...grade.tint); e.low.value.set(...grade.low); e.sat.value = grade.sat; e.contrast.value = grade.contrast; e.vig.value = grade.vig; e.grain.value = .022; e.time.value = t % 7; e.bars.value = e.fade.value = 0; e.px.value.set(1 / W, 1 / H); e.sun.value.w = 0;
  if (grade.sun && level > 1) { P.copy(grade.sun).multiplyScalar(200).add(camera.position); const front = P.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert()).z < 0; P.project(camera); const edge = Math.max(Math.abs(P.x), Math.abs(P.y)); if (front && edge < 1.7) { e.sun.value.set(P.x * .5 + .5, P.y * .5 + .5, 0, grade.shaftK * (1 - Math.max(0, edge - 1) / .7)); e.shaft.value.set(grade.shaft); } }
  draw(r, endMat, null); r.autoClear = auto; r.shadowMap.autoUpdate = sh;
}
