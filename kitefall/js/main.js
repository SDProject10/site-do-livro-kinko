import * as THREE from '../vendor/three.module.min.js';
import { buildCity, EXT, G, roadX, roadZ } from './citydata.js';
import { Player, angle, turn } from './player.js';
import { POWERS } from './storm.js';
import { U, Atmosphere, Post, TIMES, setRT } from './gfx.js';
import { loadModels } from './models.js';
import { Dress } from './dress.js';
import { packCity, kiteCapsules, RU } from './rt.js';
import { buildView } from './cityview.js';
import { Kite, POSE, Figure, Lines, SUITS, loadBodies, LOD } from './rig.js';
import { Life, FX } from './life.js';
import { Combat } from './combat.js';
import { Traffic } from './traffic.js';
import { Extras, keyName } from './extras.js';
import { Blast } from './blast.js';
import { Retro } from './retro.js';
import { Story, CHAPTERS, ARC } from './story.js';
import { Input } from './input.js';
import { Sound } from './audio.js';

const $ = s => document.querySelector(s), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
// people and cars are the same at every graphics level; levels only change how good things look
const CROWD = { peds: 100, near: 100, range: 80, cars: 230 }, REACH = 260;
export const QUALITY = {
  low: { name: 'Low', note: 'Laptops and phones', rt: 0, dress: [9, 42], car: [0, 18, 0, REACH], scale: 0.75, msaa: 0, shadow: 1024, far: 2048, ao: 0, rays: false, taps: 4, rooms: 0, leaf: 1, steam: 60, hero: 3, heroR: 14, ...CROWD, adapt: true },
  medium: { name: 'Medium', note: 'Most computers', rt: 0, dress: [16, 85], car: [9, 32, 1, REACH], scale: 1, msaa: 2, shadow: 2048, far: 4096, ao: 0, rays: true, taps: 6, rooms: 1, leaf: 1, steam: 140, hero: 7, heroR: 22, ...CROWD, adapt: true },
  high: { name: 'High', note: 'A real graphics card', rt: 1, dress: [26, 150], car: [14, 50, 3, REACH], scale: 1, msaa: 4, shadow: 4096, far: 4096, ao: 10, rays: true, taps: 10, rooms: 1, leaf: 2, steam: 280, hero: 13, heroR: 32, ...CROWD, adapt: true },
  over: { name: 'Overdrive', note: 'Every core, no safety net', rt: 2, dress: [48, 260], car: [32, 110, 10, REACH], scale: 1.35, msaa: 8, shadow: 8192, far: 8192, ao: 22, aoFull: true, rays: true, taps: 20, rooms: 1, leaf: 2, steam: 560, hero: 32, heroR: 50, ...CROWD, allCores: true, adapt: true, floor: 1 / 1.35 },
};
const KEY = 'kitefall-save-1';
const save = Object.assign({ xp: 0, ch: 0, kites: [], races: {}, suit: 'dawn', time: 'gold', q: null, rt: null, music: 0.6, sfx: 0.8, voice: 1, sens: 1, invert: false, ease: 1, assist: true }, (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })());
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
const phone = matchMedia('(pointer:coarse)').matches; if (!save.q) save.q = phone ? 'low' : (navigator.hardwareConcurrency || 4) >= 8 ? 'high' : 'medium';
const params = window.KITEFALL || {}; if (params.q) save.q = params.q; if (params.time) save.time = params.time; if (params.rt != null) save.rt = params.rt;
const tick = () => new Promise(r => setTimeout(r, 16)), load = async (p, t) => { $('#bar').style.width = p + '%'; $('#ltext').textContent = t; await tick(); };

/* ---------- interface ---------- */
const LABEL = { keys: { attack: 'the left mouse button', heal: 'H', swing: 'Shift', jump: 'Space', launch: 'E', dive: 'C', strike: 'F', link: 'T', ok: 'Enter', powers: '1, 2, 3 and 4', surge: 'V', p1: '1', p2: '2', p3: '3', p4: '4' }, pad: { attack: 'Square / X', heal: 'D-pad up', swing: 'R2', jump: 'Cross / A', launch: 'L2', dive: 'Circle / B', strike: 'Triangle / Y', link: 'D-pad down', ok: 'Start', powers: 'L1 with the face buttons', surge: 'L3 + R3', p1: 'L1 \u25A1', p2: 'L1 \u2715', p3: 'L1 \u25CB', p4: 'L1 \u25B3' }, touch: { attack: 'Hit', heal: 'the health bar', swing: 'Swing', jump: 'Jump', launch: 'Point', dive: 'Dive', strike: 'Strike', link: 'Link', ok: 'the prompt', powers: 'the green buttons', surge: 'Storm', p1: '', p2: '', p3: '', p4: '' } };
const label = k => { const d = input?.device || 'keys'; if (d === 'keys' && input && k !== 'ok' && !(k === 'attack' || k === 'swing' && !input.custom)) { if (k === 'powers') return ['p1', 'p2', 'p3', 'p4'].map(a => keyName(input.keyOf(a))).join(', ').replace(/, ([^,]*)$/, ' and $1'); const c = input.keyOf(k); if (c) return keyName(c); } return LABEL[d][k] ?? k; };
const fmt = s => (s || '').replace(/\{(\w+)\}/g, (_, k) => label(k));
let input, sayT = 0, banT = 0, toastT = 0, lastGoal = ''; const sayQ = [];
const ui = {
  goal(t, h) { const k = t + '|' + (h || '') + (input?.device || ''); if (k === lastGoal) return; lastGoal = k; $('#goal').hidden = !t; $('#gt').textContent = t || ''; $('#gh').textContent = fmt(h); },
  say(t, w) { sayQ.push([fmt(t), w, t]); }, hush() { sayQ.length = 0; if (sayT > 0) sayT = 0.01; this.snd?.hush(); }, banner(a, b) { $('#ban b').textContent = a; $('#ban span').textContent = b || ''; $('#ban').classList.add('on'); banT = 3.2; }, toast(t) { $('#toast').textContent = t; $('#toast').classList.add('on'); toastT = 2.6; }, timer(t) { $('#timer').textContent = t; $('#timer').hidden = !t; }, boss(n) { $('#boss').hidden = !n; if (n) $('#boss span').textContent = n; }, bossHp(v) { $('#boss i').style.width = v * 100 + '%'; },
};

async function start() {
  await load(6, 'Surveying the streets'); const city = buildCity();
  let q = QUALITY[save.q] || QUALITY.medium;
  const canvas = $('#c'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); } catch { $('#ltext').textContent = 'This game needs WebGL 2. Turn on hardware acceleration in your browser settings, then reload.'; return; }
  renderer.info.autoReset = true; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.NoToneMapping; renderer.setPixelRatio(1);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, 0.25, 4200); cam.shake = 0; LOD.cam = cam; const maxTex = renderer.capabilities.maxTextureSize;
  await load(22, 'Raising the skyline'); try { await Promise.race([document.fonts.load('800 80px "Barlow Condensed"'), new Promise(r => setTimeout(r, 1500))]); } catch { /* fallback face */ }
  await loadModels(); const view = buildView(scene, city, q), dress = new Dress(scene, city); packCity(city);
  await load(48, 'Suiting up Kite'); await loadBodies(); const hero = new Kite(scene, save.suit);
  await load(60, 'Rounding up the Magpies');
  await load(72, 'Waiting for good light'); const atmo = new Atmosphere(renderer, scene), post = new Post(renderer), fx = new FX(scene, save.q === 'low' ? 1200 : 3000), lines = new Lines(scene), snd = new Sound(); snd.vol = { music: save.music, sfx: save.sfx, voice: save.voice }; ui.snd = snd;
  const pl = new Player(city), life = new Life(scene, city); input = new Input(canvas, save.sens);
  post.setSolids(view.solids); let dyn = 1, W = 0, H = 0; const mb = { on: true };
  const rtOn = () => save.rt ?? q.rt, setR = k => { save.rt = k; setRT(k); resize(); persist(); };
  const resize = () => { const w = innerWidth, h = innerHeight, s = Math.min(devicePixelRatio || 1, 2) * q.scale * dyn; W = Math.round(Math.min(maxTex, w * s)); H = Math.round(Math.min(maxTex, h * s)); renderer.setSize(W, H, false); post.size(W, H, { ...q, rt: rtOn(), msaa: Math.min(q.msaa, renderer.capabilities.maxSamples) }); cam.aspect = w / h; cam.updateProjectionMatrix(); lines.mat.uniforms.res.value = H; fx.u.h.value = H * 0.9; };
  const setTime = k => { save.time = k; atmo.apply(k, view.casters, Math.min(q.far, maxTex)); persist(); };
  const setQ = k => { save.q = k; q = QUALITY[k]; LOD.near = { low: 0, medium: 8, high: 14, over: 60 }[k]; dyn = 1; setRT(rtOn()); U.uRooms.value = q.rooms; atmo.setShadow(Math.min(q.shadow, maxTex)); resize(); setTime(save.time); if (!params.noLife) life.start(q); persist(); };
  addEventListener('resize', resize);
  await load(84, 'Opening the shops'); setQ(save.q);

  const combat = new Combat({ scene, city, pl, fx, snd, lines, hero, cam, aim: V(0, 0, 1), pop: t => pop(t), score: (n, t) => { style += n; if (t) pop(t, n); }, onClear() { }, onStorm() { ui.banner('Stormheart', ''); }, onBoss() { ui.banner('The Gantry is down', ''); }, say: (t, w) => ui.say(t, w), onDefeat() { ui.banner('Knocked down', 'Odile is reeling you in'); }, onRespawn() { const r = story.roof(pl.p.x, pl.p.z, 25, 90); pl.spawn(r.x + r.w / 2 - 1.2, r.y, r.z); snd.play('heal'); } });
  const blast = new Blast(scene, (x, z, y) => city.topAt(x, z, y)), traffic = new Traffic({ blast, life, pl, combat, city, snd, fx, lines, hero, cam }), retro = new Retro(scene, city, traffic, view); life.lift = (x, z) => traffic.lift(x, z);
  const story = new Story({ scene, city, pl, fx, snd, lines, hero, c: combat, ui, save, persist }); story.apply(); combat.ease = save.ease; story.sky = k => { const q2 = k || save.time; if (atmo.key !== q2) atmo.apply(q2, view.casters, Math.min(q.far, maxTex)); };
  // which Port Solace this is: the old one, or the one The Concept made
  const setWorld = (on, keep) => { retro.set(on); snd.retro = on; document.body.classList.toggle('retro', on); if (keep) { save.world = on ? 'new' : 'old'; if (on) setTime('retro'); else if (save.time === 'retro') setTime('gold'); persist(); } };
  story.world = on => setWorld(on ?? save.world === 'new'); story.rewrite = (x, z) => { retro.wave(x, z, 9); snd.retro = true; document.body.classList.add('retro'); snd.play('rewrite'); }; story.keepWorld = () => setWorld(true, true); setWorld(save.world === 'new'); if (save.world !== 'new' && save.time === 'retro') setTime('gold');
  const sp = city.spire, hr = story.roof(-150, 60, 40, 75); story.hub = { x: hr.x + hr.w / 2 - 2, y: hr.y, z: hr.z }; { const f = story.roof(hr.x + 80, hr.z + 40, 25, 85, [hr]); story.hub2 = { x: f.x, y: f.y, z: f.z }; } const home = () => { pl.spawn(hr.x + hr.w / 2 - 1, hr.y, hr.z + 3, Math.PI / 2); C.yaw = Math.PI / 2; C.pitch = 0.1; };
  const hot = window.claude?.hot, hd = hot?.data || null;

  // shouts come from where the speaker stands, fading with distance
  combat.voiceAt = (who, ev, at) => { let v = 1, pan = 0; if (at) { const d = cam.position.distanceTo(at); if (d > 55) return; v = 1 / (1 + d * 0.05); const s = (at.x - cam.position.x) * -Math.cos(C.yaw) + (at.z - cam.position.z) * Math.sin(C.yaw); pan = clamp(s / (d + 2), -0.7, 0.7); } snd.shout(who, ev, { v, pan }); };

  /* ---------- camera ---------- */
  const C = { yaw: Math.PI / 2, pitch: 0.12, d: 5.4, idle: 9, fov: 62, pos: V(), foc: V(), roll: 0 };
  let style = 0, mode = 'menu', T = 0, real = 0, demoT = 0; const pops = [];
  const pop = (t, n) => { const e = document.createElement('div'); e.textContent = n ? `${t} +${n}` : t; $('#pops').prepend(e); setTimeout(() => e.remove(), 1500); if ($('#pops').children.length > 4) $('#pops').lastChild.remove(); };
  function camera(dt, rdt) {
    const v = pl.v, s = v.length(), hs = pl.hs; C.idle += rdt; if (Math.abs(input.lx) + Math.abs(input.ly) > 0.0008) C.idle = 0;
    if (mode === 'play') { C.yaw -= input.lx; C.pitch = clamp(C.pitch + input.ly * (save.invert ? -1 : 1), -1.15, 1.3); }
    const fly = ['air', 'swing', 'launch'].includes(pl.state);
    if (C.idle > (input.device === 'keys' && document.pointerLockElement ? 1.3 : 0.5) && hs > 7 && fly && save.assist) { const k = clamp((C.idle - 0.5) * 1.2, 0, 1) * dt; C.yaw = turn(C.yaw, Math.atan2(v.x, v.z), k * 1.5); C.pitch += (clamp(0.1 - v.y * 0.0085, -0.3, 0.62) - C.pitch) * k * 1.6; }
    if (pl.state === 'wall' && C.idle > 0.5) { C.yaw = turn(C.yaw, Math.atan2(-pl.n.x, -pl.n.z), dt * 1.4); C.pitch += (-0.42 - C.pitch) * dt * 1.5; }
    if (story.look && C.idle > 0.4) { const L = story.look, dx = L.x - pl.p.x, dz = L.z - pl.p.z; C.yaw = turn(C.yaw, Math.atan2(dx, dz), dt * 2.2); C.pitch += (clamp(-Math.atan2(L.y - pl.p.y, Math.hypot(dx, dz)) * 0.6, -0.8, 0.3) - C.pitch) * Math.min(1, dt * 2); }
    const sp01 = clamp((s - 14) / 52, 0, 1), fight = combat.active && !fly; C.low = (C.low || 0) + ((pl.load ? 1 : 0) - (C.low || 0)) * Math.min(1, rdt * 4); const D = (pl.load ? 6.9 : fight ? 6.4 : 4.7) + sp01 * 3.1 + (pl.state === 'swing' ? 0.9 : 0) + (combat.boss ? 3.5 : 0) - (cam.fin > 0 ? 2.6 : 0); cam.fin = Math.max(0, (cam.fin || 0) - rdt * 0.9); C.d += (D - C.d) * Math.min(1, rdt * 3);
    const f = V(Math.sin(C.yaw) * Math.cos(C.pitch), -Math.sin(C.pitch), Math.cos(C.yaw) * Math.cos(C.pitch)), r = V(-Math.cos(C.yaw), 0, Math.sin(C.yaw));
    const want = V(pl.p.x, pl.p.y + 0.62 - C.low * 0.3, pl.p.z).addScaledVector(r, 0.42).addScaledVector(v, -0.012 * sp01); if (C.foc.distanceToSquared(want) > 900) C.foc.copy(want); C.foc.x += (want.x - C.foc.x) * Math.min(1, rdt * 26); C.foc.z += (want.z - C.foc.z) * Math.min(1, rdt * 26); C.foc.y += (want.y - C.foc.y) * Math.min(1, rdt * 15);
    let d = C.d; const h = city.ray(C.foc.x, C.foc.y, C.foc.z, -f.x, -f.y, -f.z, C.d + 0.5); if (h) d = Math.max(0.9, h.t - 0.4); const cd = traffic.ray(C.foc, V(-f.x, -f.y, -f.z), d); if (cd < d) d = Math.max(0.9, cd - 0.3); C.dd = d < (C.dd ?? d) ? d : (C.dd ?? d) + (d - (C.dd ?? d)) * Math.min(1, rdt * 5);
    C.pos.copy(C.foc).addScaledVector(f, -C.dd); const fl = city.topAt(C.pos.x, C.pos.z, C.pos.y + 0.6) + 0.35; if (C.pos.y < fl) C.pos.y = fl;
    cam.shake *= Math.exp(-rdt * 6); const k = (cam.shake * 0.16 + sp01 ** 3 * 0.018) * (save.opt?.shake ?? 1); cam.position.copy(C.pos).add(V((Math.random() - 0.5) * k, (Math.random() - 0.5) * k, (Math.random() - 0.5) * k)); cam.up.set(0, 1, 0); cam.lookAt(C.pos.clone().add(f));
    let roll = 0; if (pl.state === 'swing') { const a = V().copy(pl.anchor).sub(pl.p).normalize(); roll = clamp(a.dot(r) * -0.35 - (hero.lean || 0) * 0.16, -0.2, 0.2); } else if (fly) roll = -(hero.lean || 0) * 0.13; C.roll += (roll - C.roll) * Math.min(1, rdt * 4); cam.rotateZ(C.roll);
    const fov = 60 + (save.opt?.fov || 0) + sp01 * 27 + (pl.zipT > 0 ? 7 : 0) - (combat.slow > 0 ? 5 : 0); C.fov += (fov - C.fov) * Math.min(1, rdt * 5); if (Math.abs(cam.fov - C.fov) > 0.01) { cam.fov = C.fov; cam.updateProjectionMatrix(); } cam.updateMatrixWorld(); C.f = f; combat.aim = f;
  }

  /* ---------- autopilot: flies behind the menu, and tests the swing ---------- */
  const auto = { yaw: Math.PI / 2, rel: 0 };
  function pilot(dt) {
    const i = { mx: 0, my: 1, yaw: auto.yaw, swing: auto.sw !== false }; if (Math.abs(pl.p.x) > EXT.x - 130 || Math.abs(pl.p.z) > EXT.z - 130) { const a = Math.atan2(-pl.p.x, -pl.p.z); auto.yaw = Math.round(a / (Math.PI / 2)) * (Math.PI / 2); } else if ((demoT += dt) > 11) { demoT = 0; auto.yaw += Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2; }
    // drift towards the middle of the street
    const s = Math.sin(auto.yaw), c = Math.cos(auto.yaw), off = Math.abs(s) > 0.7 ? (pl.p.z - roadZ(Math.round(pl.p.z / G.pz + G.rows / 2))) * Math.sign(s) : -(pl.p.x - roadX(Math.round(pl.p.x / G.px + G.cols / 2))) * Math.sign(c); i.yaw = auto.yaw + clamp(off * 0.03, -0.5, 0.5);
    auto.rel -= dt; if (pl.state === 'swing' && pl.ang > 0.66 && pl.v.y > 4) { i.swing = false; auto.rel = 0.5; } else if (auto.rel > 0) i.swing = false; else if (pl.v.y < 3 && pl.state === 'air' && !auto.ps) i.swingP = true; auto.ps = i.swing; i.jumpP = pl.state === 'ground' || pl.state === 'perch' || (pl.state === 'air' && pl.p.y < 16 && pl.v.y < -4 && pl.zipCd < 0); i.trick = pl.state === 'air' && pl.v.y > 9 && pl.p.y > 45; return i;
  }

  /* ---------- movement events ---------- */
  let rope = null, stepPh = 0, dived = 0;
  function events() {
    for (const e of pl.events) { extras?.event(e);
      story.event(e); const p = pl.p;
      if (e.type === 'attach') { lines.drop(rope); const h = e.hand; rope = lines.fire(o => hero.hand(h, o), e.at, { hold: true }); snd.play('line'); fx.burst(e.at, 6, 3, { c: 0xffe0a8, k: 2, life: 0.3, size: 0.1 }); }
      else if (e.type === 'release') { lines.drop(rope); rope = null; snd.play('release'); if (e.perfect) { combat.bark('Kite', 'swing', null, 0.1); snd.play('perfect'); if (mode === 'play') { combat.storm.gain(6); style += 15; pop('Clean release', 15); } fx.burst(p, 18, 5, { c: 0xffd08a, k: 2.5, life: 0.35, size: 0.07 }, pl.v.clone().multiplyScalar(0.6)); } if (e.perfect || e.jump || Math.random() < 0.4) { pl.flipD = pl.flip = 0.85; pl.flipS = Math.random() < 0.6 ? -1 : 1; } }
      else if (e.type === 'zip') { e.pts.forEach((q, i) => lines.fire(o => hero.hand(i ? 1 : -1, o), q, { life: 0.42 })); snd.play('zip'); pl.lofted = false; }
      else if (e.type === 'pull') { lines.drop(rope); rope = null; for (const h of [1, -1]) lines.fire(o => hero.hand(h, o), e.at, { life: 0.75 }); snd.play('line'); }
      else if (e.type === 'launch') { snd.play(e.perfect ? 'zip' : 'jump'); pl.lofted = true; if (e.perfect) { style += 20; snd.play('perfect'); if (mode === 'play') pop('Clean launch', 20); fx.dust(V(p.x, p.y - 0.95, p.z), 14, 6); pl.flipD = pl.flip = 0.7; pl.flipS = 1; } }
      else if (e.type === 'jump' || e.type === 'walljump' || e.type === 'vault') { snd.play('jump'); pl.lofted = e.type === 'jump' && pl.hs > 9; if (e.type === 'walljump') { pl.flipD = pl.flip = 0.55; pl.flipS = -1; } }
      else if (e.type === 'land' && e.f > 4) { snd.play('land', Math.min(1, e.f / 30)); if (e.f > 15) { fx.dust(V(p.x, p.y - 0.95, p.z), 16, 5); cam.shake = Math.max(cam.shake, Math.min(0.9, e.f / 55)); } }
      else if (e.type === 'roll' && e.roll) pl.rollT = 0.85; else if (e.type === 'perch') { snd.play('land', 0.4); fx.dust(V(p.x, p.y - 0.95, p.z), 5, 2); } else if (e.type === 'wall') snd.play('step', 3); else if (e.type === 'trickEnd' && mode === 'play') { style += e.score; pop('Air trick', e.score); story.save.xp += Math.round(e.score / 8); combat.focus = Math.min(100, combat.focus + e.score / 14); } else if (e.type === 'splash') { snd.play('splash'); ui.toast('The ferry fished you out'); }
    }
    pl.events.length = 0;
  }

  /* ---------- HUD ---------- */
  const mm = $('#mini'), mx = mm.getContext('2d'), marks = new Map(), tgt = $('#tgt'); const pv = V(); let hudT = 0;
  const mapImg = document.createElement('canvas'); { const s = 0.8; mapImg.width = (EXT.x * 2 + 60) * s; mapImg.height = (EXT.z * 2 + 60) * s; const x = mapImg.getContext('2d'); x.scale(s, s); x.translate(EXT.x + 30, EXT.z + 30); x.fillStyle = '#2b3d42'; x.fillRect(-EXT.x - 20, -EXT.z - 20, EXT.x * 2 + 40, EXT.z * 2 + 40); for (const b of city.blocks) { x.fillStyle = b.type === 1 ? '#5b7a45' : b.type === 2 ? '#8d7d5e' : b.type === 3 ? '#7a5a3c' : '#16252a'; x.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); } for (const b of city.boxes) if (!b.prop) { const k = clamp(b.y1 / 200, 0, 1); x.fillStyle = `rgb(${50 + k * 150},${74 + k * 120},${78 + k * 90})`; x.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0); } }
  function drawMap(x, w, h, cx, cz, z, rot) { x.save(); x.clearRect(0, 0, w, h); x.translate(w / 2, h / 2); x.rotate(rot); x.scale(-z, -z); x.translate(-cx, -cz); x.drawImage(mapImg, -EXT.x - 30, -EXT.z - 30, EXT.x * 2 + 60, EXT.z * 2 + 60);
    const dot = (px, pz, c, r) => { x.fillStyle = c; x.beginPath(); x.arc(px, pz, r / z, 0, 7); x.fill(); }; const R = Math.min(w, h) / 2 - 8; for (const m of story.marks) { let a = m.x - cx, b = m.z - cz; const d = Math.hypot(a, b) * z; if (d > R && rot !== null && mode === 'play') { if (m.k !== 'goal' && m.k !== 'story' && m.k !== 'crime') continue; a *= R / d; b *= R / d; } dot(cx + a, cz + b, m.c, m.k === 'kite' ? 3 : 5.5); } for (const e of combat.list) if (e.alive) dot(e.p.x, e.p.z, '#ff5a40', 3.4); for (const a of combat.allies) dot(a.p.x, a.p.z, '#8dffd2', 3);
    x.translate(pl.p.x, pl.p.z); x.rotate(-pl.yaw); x.scale(1 / z, 1 / z); x.fillStyle = '#fff7e6'; x.beginPath(); x.moveTo(0, 9); x.lineTo(5.5, 0); x.lineTo(0, -6); x.lineTo(-5.5, 0); x.fill(); x.restore(); }
  function hud(dt) {
    const w = innerWidth, h = innerHeight; const show = mode === 'play';
    const lk = show && combat.link?.at; tgt.classList.toggle('link', !!lk); const ht = lk ? 'Aim at an enemy, wall or object, then press {link}' : show ? traffic.hint : ''; $('#lk').hidden = !ht; if (ht) $('#lk').textContent = fmt(ht); const q = lk ? { x: lk.at.x, y: lk.at.y - 0.4, z: lk.at.z } : show && ['air', 'swing', 'ground', 'perch', 'wall'].includes(pl.state) ? pl.findTarget(cam.position, C.f) : null; if (q) { pv.set(q.x, q.y + 0.4, q.z).project(cam); tgt.style.transform = `translate(${(pv.x * 0.5 + 0.5) * w}px,${(-pv.y * 0.5 + 0.5) * h}px)`; tgt.hidden = pv.z > 1; } else tgt.hidden = true;
    barHud(show); const seen = new Set(); if (show) for (const m of story.marks) { const k = m.k + (m.label || '') + (m.k === 'kite' ? m.x | 0 : ''); seen.add(k); let e = marks.get(k); if (!e) { e = document.createElement('div'); e.className = 'mk ' + m.k; e.innerHTML = '<i></i><span></span>'; $('#marks').append(e); marks.set(k, e); } pv.set(m.x, m.y + 1, m.z).applyMatrix4(cam.matrixWorldInverse); const back = pv.z > 0; pv.applyMatrix4(cam.projectionMatrix); let x = pv.x, y = pv.y; if (back) { x = -x; y = -1; const l = Math.max(Math.abs(x), 0.01); x = (x / l) * 0.92; } if ((m.k === 'kite' || m.k === 'race') && (back || Math.abs(x) > 1 || Math.abs(y) > 1)) { e.style.opacity = 0; continue; } const d = Math.hypot(m.x - pl.p.x, m.y - pl.p.y, m.z - pl.p.z); x = clamp(x, -0.85, 0.85); y = clamp(y, -0.72, 0.74); e.style.transform = `translate(${(x * 0.5 + 0.5) * w}px,${(-y * 0.5 + 0.5) * h}px)`; e.style.opacity = m.k === 'kite' ? 0.75 : combat.active && m.k !== 'goal' ? 0.25 : 1; const t = m.k === 'kite' ? '' : (m.label && d < 260 ? m.label + ' ' : '') + Math.round(d) + ' m'; if (e.lastChild.textContent !== t) e.lastChild.textContent = t; } for (const [k, e] of marks) if (!seen.has(k)) { e.remove(); marks.delete(k); }
    // danger cue around the helmet
    const wn = combat.warnT > 0 && show; $('#warn').hidden = !wn; if (wn) { pv.set(pl.p.x, pl.p.y + 0.95, pl.p.z).project(cam); $('#warn').style.transform = `translate(${(pv.x * 0.5 + 0.5) * w}px,${(-pv.y * 0.5 + 0.5) * h}px)`; }
    if ((hudT -= dt) > 0) return; hudT = 0.05; $('#hp i').style.width = (combat.hp / combat.maxHp) * 100 + '%'; $('#hp').classList.toggle('low', combat.hp < 35); $('#fo i').style.width = combat.focus + '%'; $('#fo').classList.toggle('full', combat.focus >= 100); $('#ammo').textContent = '\u25C6'.repeat(combat.ammo) + '\u25C7'.repeat(8 - combat.ammo); $('#ammo').setAttribute('aria-label', combat.ammo + ' cable shots'); $('#net').textContent = combat.net > 0 ? `Net ${Math.ceil(combat.net)} s` : 'Net ready'; $('#combo').hidden = combat.combo < 2; $('#combo b').textContent = combat.combo; powerHud();
    $('#spd').textContent = Math.round(pl.speed * 3.6) + ' km/h'; $('#lvl').textContent = `Level ${story.level()}`; const pr = $('#prompt'); const n = story.near; pr.hidden = !n || combat.active; if (n) pr.textContent = `${n.t} (${LABEL[input.device].ok})`; $('#fin').hidden = !(combat.focus >= 100 && combat.active);
    drawMap(mx, mm.width, mm.height, pl.p.x, pl.p.z, 0.62, C.yaw + 0); if (perfOn) { const ms = life.ms, sum = Object.values(ms).reduce((a, b) => a + b, 0); $('#perf').textContent = `${fps.toFixed(0)} fps  ${W}x${H}  ${life.cores} threads of ${navigator.hardwareConcurrency || '?'}\n${(post.tris / 1e6).toFixed(2)}M triangles  ${post.calls} draws\n${q2n(q.peds)} people  ${q2n(q.cars)} cars  ${q2n(dress.n)} wall pieces  workers ${sum.toFixed(1)} ms`; }
  }
  // the power buttons: a shade drains as each one recharges
  const pw = Object.keys(POWERS).map(k => { const b = document.createElement('button'); b.type = 'button'; b.dataset.a = k; b.setAttribute('aria-label', POWERS[k].name); b.innerHTML = `<i></i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${{ p1: 'M7 20l3-7H6l7-10-2 7h5L9 20zM3 5l2 2M21 5l-2 2M12 1v1', p2: 'M2 8h9l-3 4h13M2 16h7l3-4M17 8l4 4-4 4', p3: 'M12 2v13M7 10l5 6 5-6M2 21h20M4 17l-2-2M20 17l2-2', p4: 'M12 9l3 3-3 3-3-3zM2 4l5 4M22 4l-5 4M2 20l5-4M22 20l-5-4', surge: 'M12 2l7 8-7 12L5 10zM5 10h14M12 2v20' }[k]}"/></svg><b></b>`; $('#pw').append(b); return { k, b, i: b.firstChild, t: b.lastChild }; }); input.setupTouch($('#touch'));
  const powerHud = () => { const st = combat.storm; for (const o of pw) { const left = o.k === 'surge' ? (st.on ? 0 : 1 - st.charge / 100) : st.cd[o.k] / POWERS[o.k].cd; o.i.style.transform = `scaleY(${left.toFixed(3)})`; o.b.classList.toggle('ready', left <= 0); o.b.classList.toggle('live', o.k === 'surge' && st.on); const t = label(o.k); if (o.t.textContent !== t) o.t.textContent = t; } if (combat.active && !save.stormTip) { save.stormTip = true; persist(); ui.say('Your lines are holding a charge from the storm. Let it out with {powers}. When the kite fills up, press {surge}.', 'Odile'); } };
  // a thin health bar over anyone who has been hurt
  const bars = Array.from({ length: 10 }, () => { const e = document.createElement('div'); e.className = 'eb'; e.hidden = true; e.append(document.createElement('i')); $('#marks').before(e); return e; });
  const barHud = show => { let n = 0; if (show) for (const e of combat.list) { if (!e.alive || e.boss || e.hp >= e.max || n >= bars.length) continue; pv.set(e.p.x, e.p.y + 2.08 * e.k.scale, e.p.z); const d = pv.distanceTo(cam.position); if (d > 40) continue; pv.project(cam); if (pv.z > 1) continue; const b = bars[n++]; b.hidden = false; b.style.transform = `translate(${(pv.x * 0.5 + 0.5) * innerWidth}px,${(-pv.y * 0.5 + 0.5) * innerHeight}px) scale(${clamp(9 / d, 0.45, 1).toFixed(2)})`; b.firstChild.style.width = Math.max(3, e.hp / e.max * 100) + '%'; } for (; n < bars.length; n++) bars[n].hidden = true; };
  const q2n = n => n.toLocaleString('en'); let perfOn = false, fps = 60, acc = 0, cnt = 0;

  /* ---------- menus ---------- */
  const open = m => { mode = m; document.body.dataset.mode = m; input.active = m === 'play'; input.still(); for (const s of document.querySelectorAll('.screen')) s.hidden = s.id !== 's-' + m; if (m !== 'play') { snd.hush(); input.unlock(); snd.duck(0.5); } else { snd.start(); snd.duck(1); input.lock(); canvas.focus(); } if (m === 'pause' || m === 'menu') refresh(); if (m === 'map') bigMap(); };
  input.onUnlock = () => { if (mode === 'play') open('pause'); };
  const bigMap = () => { const c = $('#big'), r = c.getBoundingClientRect(); c.width = r.width * 2; c.height = r.height * 2; const z = Math.min(c.width / (EXT.x * 2 + 60), c.height / (EXT.z * 2 + 60)); drawMap(c.getContext('2d'), c.width, c.height, 0, 0, z, Math.PI); $('#mapinfo').textContent = `${save.kites.length} of ${story.kites.length} lost kites found. ${Object.keys(save.races).length} of 4 line races run.`; };
  const seg = (id, o, cur, f) => { const e = $(id); e.innerHTML = ''; for (const [k, n, t] of o) { const b = document.createElement('button'); b.type = 'button'; b.textContent = n; if (t) { const s = document.createElement('small'); s.textContent = t; b.append(s); } b.setAttribute('aria-pressed', k === cur); b.onclick = () => { snd.play('ui'); f(k); refresh(); }; e.append(b); } };
  function refresh() {
    for (const p of ['#m', '#p']) { seg(p + '-q', Object.entries(QUALITY).map(([k, v]) => [k, v.name, v.note]), save.q, setQ); seg(p + '-r', [[0, 'Off', 'Fastest'], [1, 'On', 'Reflections and bounced light'], [2, 'Max', 'Double reflections, three times the rays']], rtOn(), setR); seg(p + '-t', Object.entries(TIMES).filter(([, v]) => !v.world || save.world === 'new').map(([k, v]) => [k, v.name]), save.time, setTime); } $('#world').hidden = !save.world; seg('#p-w', [['old', 'Port Solace', 'As it was'], ['new', 'City of Tomorrow', 'As The Concept left it']], save.world, k => { if (story.busy === 'ch') { ui.toast('Finish or leave the chapter first'); return; } setWorld(k === 'new', true); });
    const open_ = i => i < ARC ? i <= save.ch : i - ARC <= (save.arc || 0); const lv = story.level(), need = { dawn: 1, harbour: 3, ember: 5, frost: 7 }; seg('#p-s', Object.entries(SUITS).map(([k, v]) => [k, v.name, lv >= need[k] ? '' : `Level ${need[k]}`]), save.suit, k => { if (lv < need[k]) return; save.suit = k; hero.setSuit(k); persist(); }); seg('#p-c', CHAPTERS.map((c, i) => [i, c.name, open_(i) ? '' : 'Locked']), -1, i => { if (!open_(i)) return; open('play'); story.chapter(i); }); $('#play').textContent = save.xp ? 'Continue' : 'Play'; $('#stats').textContent = `Level ${lv}, ${save.xp} xp, best combo ${combat.best}`;
  }
  const begin = () => { snd.start(); lines.l.forEach(l => { l.on = l.hold = false; l.free = null; l.m.visible = false; }); rope = null; style = 0; combat.act = null; home(); open('play'); if (!save.xp) story.chapter(0); else if (save.world === 'new') ui.say('Good morning from the City of Tomorrow! The sky lanes are clear and nobody is worried about anything.', 'Odile'); else ui.say('Good to see you up there. The amber light is work. The white one is a family I cannot explain.', 'Odile'); };
  $('#play').onclick = begin; $('#resume').onclick = () => open('play'); $('#mapback').onclick = () => open('play'); $('#tohome').onclick = () => { story.abort(); home(); open('play'); }; $('#pbtn').onclick = () => open('pause'); $('#prompt').onclick = () => story.near?.f(); $('#full').onclick = () => { try { document.documentElement.requestFullscreen?.()?.catch?.(() => ui.toast('Full screen is not available here')); } catch { /* refused */ } };
  $('#perfb').onclick = () => { perfOn = !perfOn; $('#perf').hidden = !perfOn; $('#perfb').setAttribute('aria-pressed', perfOn); };
  for (const [id, k, f] of [['#v-music', 'music', v => snd.setVol('music', v)], ['#v-sfx', 'sfx', v => snd.setVol('sfx', v)], ['#v-voice', 'voice', v => { snd.vol.voice = v; }], ['#v-sens', 'sens', v => { input.sens = v; }]]) { $(id).value = save[k]; $(id).oninput = e => { save[k] = +e.target.value; f(save[k]); persist(); }; } for (const [id, k] of [['#v-inv', 'invert'], ['#v-asst', 'assist']]) { $(id).checked = save[k]; $(id).onchange = e => { save[k] = e.target.checked; persist(); }; } $('#v-easy').checked = save.ease < 1; $('#v-easy').onchange = e => { combat.ease = save.ease = e.target.checked ? 0.4 : 1; persist(); };

  const extras = new Extras({ save, persist, pl, combat, traffic, story, input, snd, fmt, mode: () => mode, back: () => open('play'), relabel: () => { lastGoal = ''; }, wipe: () => { try { localStorage.removeItem(KEY); } catch { /* private mode */ } location.reload(); } });

  /* ---------- frame ---------- */
  function sim(rdt) {
    extras?.menuPad(rdt); extras?.update(rdt);
    const inp = input.read(rdt); if (mode === 'play' && inp.pauseP) { open('pause'); return rdt; } if (inp.mapP && (mode === 'play' || mode === 'map')) open(mode === 'play' ? 'map' : 'play'); else if (mode === 'pause' && inp.pauseP) open('play'); if (mode === 'pause' || mode === 'map') return 0;
    combat.slow = Math.max(0, combat.slow - rdt); combat.stop = Math.max(0, combat.stop - rdt); const k = combat.stop > 0 ? 0.04 : combat.slow > 0 ? 0.28 : 1, dt = rdt * k; T += dt; U.uTime.value += dt;
    const act = mode === 'menu' || params.auto ? pilot(dt) : inp; act.yaw = mode === 'menu' || params.auto ? act.yaw : C.yaw; const dodging = combat.active && pl.state === 'ground'; if (dodging) act.dive = false;
    if (story.near && act.okP) act.attackP = false; const strikeWas = act.strikeP; if (combat.downed) { act.mx = act.my = 0; act.swing = act.jumpP = act.launchP = false; }
    if (story.near && act.okP) act.linkP = false; traffic.update(dt, act, mode === 'play'); retro.update(dt);
    const n = Math.ceil(dt / (1 / 90)) || 1; for (let i = 0; i < n; i++) { if (i) for (const a in act) if (a.endsWith('P')) act[a] = false; if (mode === 'play') combat.update(dt / n, act); else if (!i) combat.storm.update(dt); pl.update(dt / n, act); }
    if (pl.dive && pl.v.y < -30) { if ((dived += dt) > 0.7) { story.event({ type: 'dived' }); dived = -9; } } else if (pl.state !== 'air') dived = 0;
    pl.flip = Math.max(0, (pl.flip || 0) - dt); pl.rollT = Math.max(0, (pl.rollT || 0) - dt); if (pl.state !== 'air') pl.flip = 0; events(); if (rope && pl.state !== 'swing') { lines.drop(rope); rope = null; }
    if ((pl.state === 'ground' || pl.state === 'wall') && pl.speed > 3) { stepPh += dt * pl.speed * 0.55; if (stepPh > 1) { stepPh = 0; snd.play('step', pl.speed / 12); } }
    if (mode === 'play') story.update(dt, act); if (mode === 'menu') { C.idle = 9; }
    return dt;
  }
  function draw(dt, rdt) {
    camera(dt, rdt); if (mode === 'menu') menuCam(rdt); const A = combat.act; let ao = null; if (A) { ao = { pose: A.pose, k: A.k, spin: A.spin, axis: A.axis, load: A.load }; } else if (combat.downed) ao = { pose: POSE.slump, k: 8 }; hero.update(dt, pl, T, ao); hero.cloth(Math.max(dt, 1e-3), pl.v, T); lines.update(dt); fx.update(dt); blast.update(dt, cam);
    if (pl.speed > 34 && Math.random() < 0.7) { const a = Math.random() * 6.28, r = 2 + Math.random() * 3.4, d = pl.v.clone().normalize(), u = V(-d.z, 0, d.x).normalize(), w = u.clone().cross(d), q = pl.p.clone().addScaledVector(d, 16).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); fx.add(q.x, q.y, q.z, 0, 0, 0, { c: 0xfff0d8, k: 0.5, life: 0.4, size: 0.035 }); }
    if (!params.noLife && mode !== 'pause') life.update(dt, T, pl.p); dress.update(cam, q); U.uEye.value.copy(cam.position); if (rtOn()) { kiteCapsules(hero.b); RU.uSuit.value.set(SUITS[save.suit].c[0]); RU.uSuit2.value.set(SUITS[save.suit].c[1]); } U.uHero.value.copy(pl.p); atmo.follow(pl.p); U.uInvView.value.copy(cam.matrixWorld);
    const o = post.mOut.uniforms; o.time.value = real % 60; o.hurt.value += ((combat.hurtT * 0.7 + (combat.hp < 30 ? 0.22 + 0.1 * Math.sin(real * 6) : 0)) - o.hurt.value) * 0.3; o.focus.value += ((combat.slow > 0 ? 0.8 : 0) - o.focus.value) * 0.15; o.sp.value += ((save.opt.blur ? clamp((pl.speed - 26) / 40, 0, 1) : 0) - o.sp.value) * 0.1; pv.copy(pl.p).project(cam); o.hero.value.set(pv.x * 0.5 + 0.5, pv.y * 0.5 + 0.5); post.render(scene, cam, U.uSunDir.value, rdt); hud(rdt);
    snd.frame(mode === 'play' ? pl.speed : pl.speed * 0.4, pl.p.y, combat.active ? 2 : pl.speed > 17 ? 1 : 0);
    if (banT > 0 && (banT -= rdt) <= 0) $('#ban').classList.remove('on'); if (toastT > 0 && (toastT -= rdt) <= 0) $('#toast').classList.remove('on'); if (sayT > 0) { if ((sayT -= rdt) <= 0) $('#say').hidden = true; } else if (sayQ.length && mode === 'play') { const [t, w, raw] = sayQ.shift(), id = snd.vo?.LINES[raw]; if (snd.vo && !id && params.manual) console.warn('NO VOICE ' + raw); if (id) { snd.hush(); snd.speak(id, { story: true }).then(d => { if (d) sayT = Math.max(1, d + 0.35); }); } $('#say b').textContent = w; $('#say span').textContent = t; $('#say').hidden = false; sayT = 2.2 + t.length * 0.055; snd.play('radio'); }
  }
  function menuCam(rdt) { const a = real * 0.07 + 2.2; const side = V(Math.cos(a) * 7.5, 1.6 + Math.sin(real * 0.23) * 1.6, Math.sin(a) * 7.5).addScaledVector(pl.v, 0.05), at = pl.p.clone().add(side), h = city.ray(pl.p.x, pl.p.y, pl.p.z, side.x / side.length(), side.y / side.length(), side.z / side.length(), side.length() + 0.5); if (h) at.copy(pl.p).addScaledVector(side.normalize(), Math.max(1.2, h.t - 0.5)); at.y = Math.max(at.y, city.floor(at.x, at.z) + 0.6); cam.position.copy(at); const wide = innerWidth > 800; cam.fov = 58; cam.updateProjectionMatrix(); cam.lookAt(pl.p); if (wide) cam.rotateY(0.3); cam.updateMatrixWorld(); C.f = V(0, 0, 1); }
  let last = performance.now(), slowN = 0, avg = 1 / 60, owed = 0, wait = 14, raised = -1e9;
  // Screens show frames at an even pace even when the browser reports uneven times, so motion follows the average and pays back the difference.
  const even = raw => { if (raw > avg * 2.2 || raw < avg * 0.4) { avg += (Math.min(raw, 0.05) - avg) * 0.1; owed = 0; return raw; } avg += (raw - avg) * 0.08; const d = avg + owed * 0.12; owed += raw - d; return d; };
  function frame(now) { requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; const rdt = Math.min(0.05, Math.max(0.001, even(raw))); real += rdt; acc += raw; if (++cnt >= 30) { fps = cnt / acc; cnt = 0; acc = 0; if (q.adapt && !document.hidden && !params.noAdapt) { if (fps < 48 && dyn > (q.floor || 0.5) + 0.001) { if (++slowN > 1) { if (now - raised < 12000) wait = Math.min(240, wait * 2); dyn = Math.max(q.floor || 0.5, dyn - 0.12); slowN = 0; resize(); } } else if (fps > 58.5 && dyn < 1) { if (--slowN < -wait) { dyn = Math.min(1, dyn + 0.1); slowN = 0; raised = now; resize(); } } else slowN = 0; } } draw(sim(rdt), rdt); }

  pl.spawn(roadX(6), 70, roadZ(12), Math.PI); pl.state = 'air'; pl.v.set(0, 0, -22); auto.yaw = Math.PI; C.foc.copy(pl.p);
  await load(96, 'Winding the cables');
  { // build every shader and send every body to the graphics card now, not when an enemy first appears
    const cast = ['thug', 'striker', 'gunner', 'bruiser', 'blank', 'tome', 'ines', 'lina', 'bento'].map(body => new Figure(scene, { body, palette: [] })); cast.forEach(f => { f.root.position.copy(pl.p); f.lods.forEach(m => { m.visible = true; }); }); combat.spawn('gunner', pl.p.x, pl.p.z); combat.spawn('striker', pl.p.x, pl.p.z);
    renderer.setRenderTarget(post.rt); await Promise.race([renderer.extensions.has('KHR_parallel_shader_compile') ? renderer.compileAsync(scene, cam) : renderer.compile(scene, cam), new Promise(r => setTimeout(r, 20000))]); renderer.setRenderTarget(null);
    sim(1 / 60); draw(1 / 60, 1 / 60); cast.forEach(f => f.dispose()); combat.clear();
  }
  sim(1 / 60); draw(1 / 60, 1 / 60); await load(100, 'Ready'); $('#load').hidden = true; open('menu');
  if (hd?.p && Date.now() - hd.at < 60000) { begin(); story.abort(); pl.spawn(hd.p[0], hd.p[1], hd.p[2], hd.yaw); C.yaw = hd.yaw; open('pause'); }
  hot?.snapshot?.(() => (mode === 'play' || mode === 'pause' ? { p: [pl.p.x, city.topAt(pl.p.x, pl.p.z), pl.p.z], yaw: C.yaw, at: Date.now() } : {}));
  window.__kf = { extras, blast, dress, traffic, retro, setWorld, setR, pl, hero, combat, story, city, cam, C, scene, renderer, post, life, atmo, input, save, open, begin, setTime, setQ, pilot, sim, draw, U, get mode() { return mode; }, get fps() { return fps; }, step(n = 1, dt = 1 / 60, show = true) { for (let i = 0; i < n; i++) { real += dt; const d = sim(dt); if (show && i === n - 1) draw(d, dt); else { camera(d, dt); hero.update(d, pl, T, combat.act ? { pose: combat.act.pose, k: combat.act.k, spin: combat.act.spin, axis: combat.act.axis, load: combat.act.load } : null); hero.cloth(d || 1e-3, pl.v, T); lines.update(d); fx.update(d); blast.update(d, cam); } } } };
  if (!params.manual) requestAnimationFrame(t => { last = t; frame(t); });
}
start().catch(e => { console.error(e); $('#ltext').textContent = 'Something failed while loading: ' + e.message; });
