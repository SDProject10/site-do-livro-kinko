// One session on court: a match, a drill, or the bots playing behind the menu. The rules, physics, bots and coach are the shared
// modules, the same code as in Roblox. This file reads the controls, moves you, follows the ball with your eyes, and draws.
import { THREE, v3, clamp, sound, listen, wake } from './assets.js';
import { scene, camera, renderer, marks, zones, drawBall, cutTrail, drawWorld, ringAt, puff, cheer, setTrail, venueName } from './world.js';
import { Person, LOOKS } from './people.js';
import { V } from './luau.js';
import { Config, Match, Coach, Score, Brain, Swing, Walk, CameraMath, Racket, Shots, Drills } from './shared.js';
const P = Config.Player, C = Config.Court, STEP = Config.Sim.step, $ = s => document.querySelector(s);
export const game = { plan: null, kind: 'none', m: null, coach: null, me: null, paused: true, settings: {}, on: {}, order: { aimX: 0, aimZ: .55 }, log: null };
let time = 0, clock = 0; const people = new Map(); let looks = {};
const emit = (k, ...a) => game.on[k]?.(...a);

// ---- controls: touch, mouse and keyboard, controller. Hold to prepare, let go to hit
export const input = { x: 0, z: 0, holding: null, since: 0, lookBack: false, touch: false, any: false }; const down = new Set(); let stickId = null, hitId = null, from = null, hitFrom = null, padTouch = false;
export function press(kind) { if (game.paused || input.holding || game.kind === 'demo') return; input.holding = kind; input.since = time; if (game.kind === 'drill' && game.coach.state === 'ask') { input.holding = null; return; } const m = game.m; if (m && m.stage === 'ready' && (!m.drill || game.coach.state === 'serve')) Match.press(m, game.me.id); }
export function release(kind) {
  if (!input.holding) return; const k = kind || input.holding; input.holding = null; $('#lob').classList.remove('on'); $('#touch').classList.remove('on'); if (game.paused) return;
  const m = game.m, charge = clamp((time - input.since) / P.chargeTime, 0, 1), o = game.order; if (!m) return;
  const h = Match.swing(m, game.me.id, { charge, aimX: o.aimX, aimZ: o.aimZ, lob: k === 'lob', touch: k === 'touch' || input.touch }); input.any = true; if (h) game.calm = .12; game.reset = .5;
}
const aimBy = (dx, dy) => { game.order.aimX = clamp(game.order.aimX + dx, -1, 1); game.order.aimZ = clamp(game.order.aimZ - dy, 0, 1); view.free.x -= dx * .9; view.free.y = clamp(view.free.y - dy * .9, -1.1, 1.1); };
{
  const pad = $('#pad'), stick = $('#stick'), nub = $('#stick i');
  const start = (e, kind) => { if (hitId !== null) return; hitId = e.pointerId; from = { x: e.clientX, y: e.clientY }; hitFrom = { ...from, t: performance.now() }; press(kind); };
  pad.addEventListener('pointerdown', e => {
    wake(); if (e.pointerType === 'mouse') { if (!document.pointerLockElement && !game.paused) { try { pad.requestPointerLock()?.catch?.(() => {}); } catch {} } press(e.button === 2 ? 'lob' : 'hit'); return; }
    if (!padTouch) { padTouch = true; $('#keys').hidden = false; } e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch {}
    if (e.clientX < innerWidth * .42) { if (stickId !== null) return; stickId = e.pointerId; const r = stick.offsetWidth / 2; stick.style.cssText = `left:${e.clientX - r}px;top:${e.clientY - r}px;bottom:auto`; stick.at = { x: e.clientX, y: e.clientY }; } else start(e, 'hit');
  });
  const move = e => {
    if (e.pointerType === 'mouse') { if (game.paused) return; const k = document.pointerLockElement ? .0032 : .0045; aimBy(e.movementX * k, e.movementY * k); return; }
    if (e.pointerId === stickId) { const dx = e.clientX - stick.at.x, dy = e.clientY - stick.at.y, d = Math.hypot(dx, dy), most = 46, k = d > most ? most / d : 1; nub.style.transform = `translate(${dx * k}px,${dy * k}px)`; const dead = d < 7 ? 0 : 1; input.x = dead * dx * k / most; input.z = dead * dy * k / most; }
    else if (e.pointerId === hitId) { aimBy((e.clientX - from.x) * .0085, (e.clientY - from.y) * .0085); from = { x: e.clientX, y: e.clientY }; }
  };
  const end = e => {
    if (e.pointerType === 'mouse') { release(); return; }
    if (e.pointerId === stickId) { stickId = null; input.x = input.z = 0; nub.style.transform = ''; stick.style.cssText = ''; }
    else if (e.pointerId === hitId) { hitId = null; const up = hitFrom.y - e.clientY, quick = performance.now() - hitFrom.t < 330; if (e.type === 'pointercancel') { input.holding = null; return; } release(input.holding === 'hit' && quick && up > 60 && up > Math.abs(e.clientX - hitFrom.x) * 1.4 ? 'lob' : undefined); }
  };
  addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end); addEventListener('contextmenu', e => e.preventDefault());
  for (const k of ['lob', 'touch']) $('#' + k).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); wake(); if (e.pointerType === 'mouse') { press(k); } else start(e, k); $('#' + k).classList.add('on'); });
  $('#look').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); input.lookBack = true; $('#look').classList.add('on'); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) $('#look').addEventListener(t, () => { input.lookBack = false; $('#look').classList.remove('on'); });
  addEventListener('keydown', e => { if (e.repeat || e.target.matches?.('select')) return; down.add(e.code); if (game.paused) { if (e.code === 'Escape') emit('menu'); return; } if (e.code === 'Space') { e.preventDefault(); press('hit'); } if (e.code === 'KeyE') press('lob'); if (e.code.startsWith('Shift')) input.touch = true; if (e.code === 'KeyQ') input.lookBack = true; if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'KeyM') emit('menu'); if (/^Digit[1-4]$/.test(e.code)) emit('digit', +e.code[5]); });
  addEventListener('keyup', e => { down.delete(e.code); if (e.code === 'Space' || e.code === 'KeyE') release(); if (e.code.startsWith('Shift')) input.touch = false; if (e.code === 'KeyQ') input.lookBack = false; });
  addEventListener('blur', () => { down.clear(); input.holding = null; input.touch = input.lookBack = false; });
}
const held = {}; let padNow = null;
function readPad() {
  const g = [...(navigator.getGamepads?.() || [])].find(Boolean); padNow = g; if (!g) return null; const b = i => g.buttons[i]?.pressed || g.buttons[i]?.value > .4, on = (i, f, u) => { const n = !!b(i); if (n !== !!held[i]) { held[i] = n; n ? f?.() : u?.(); } };
  on(7, () => press('hit'), () => release()); on(0, () => press('hit'), () => release()); on(5, () => press('lob'), () => release()); on(6, () => { input.touch = true; }, () => { input.touch = false; }); on(4, () => { input.lookBack = true; }, () => { input.lookBack = false; }); on(9, () => emit('menu'));
  const dead = x => Math.abs(x) < .16 ? 0 : x; return { x: dead(g.axes[0] || 0), z: dead(g.axes[1] || 0), ax: dead(g.axes[2] || 0), az: dead(g.axes[3] || 0) };
}
function wish(dt) {
  let x = input.x, z = input.z; if (down.has('KeyA') || down.has('ArrowLeft')) x--; if (down.has('KeyD') || down.has('ArrowRight')) x++; if (down.has('KeyW') || down.has('ArrowUp')) z--; if (down.has('KeyS') || down.has('ArrowDown')) z++;
  const p = readPad(); if (p) { x += p.x; z += p.z; if (p.ax || p.az) aimBy(p.ax * dt * 1.9, p.az * dt * 1.9); } const l = Math.hypot(x, z); return l > 1 ? [x / l, z / l] : [x, z];
}

// ---- who is on court
export function setLooks(l) { looks = l; }
function clearPeople() { for (const p of people.values()) p.remove(); people.clear(); }
function person(s) {
  let p = people.get(s.id); if (p && p.seat === s) return p; if (p) p.remove();
  const own = s === game.me && game.kind !== 'demo', racket = s.look?.racket || Racket.standard; p = new Person(LOOKS[(s.look?.face ?? s.id * 3) % LOOKS.length], s.pair, racket, own); p.seat = s; people.set(s.id, p); return p;
}

// ---- the eyes: follow the ball, also when it goes behind you and comes back off the glass
export const view = { yaw: 0, pitch: -.06, yv: 0, pv: 0, body: 0, free: { x: 0, y: -.06 }, eye: v3(0, 1.62, 8), rate: 0, bob: 0 };
const MODE = { full_: 'Full', soft_: 'Soft', off: 'Off' };
function look(dt, me, side, seen) {
  const s = game.settings, eye = v3(me.pos.x, 1.62, me.pos.z); if (view.eye.distanceTo(eye) > 1.4) { view.eye.copy(eye); view.yaw = view.body = view.yv = 0; view.pitch = -.06; view.free = { x: 0, y: -.06 }; } else view.eye.lerp(eye, 1 - Math.exp(-dt * 30));
  const mode = CameraMath.modes[MODE[s.tracking] || 'Full']; let gy = 0, gp = -.07, most = mode.maxSpeed;
  if (mode.strength === 0) { gy = view.free.x + (input.lookBack ? Math.PI : 0); gp = view.free.y; most = 12; }
  else if (input.lookBack) { gy = view.yaw < 0 ? -Math.PI : Math.PI; most = 12; }
  else if (seen) { const [a, b] = CameraMath.goal(V(view.eye.x * side, view.eye.y, view.eye.z * side), V(seen.x * side, seen.y, seen.z * side), mode, view.yaw); gy = a; gp = b; }
  game.calm = Math.max(0, (game.calm || 0) - dt); const was = view.yaw;
  if (game.calm > 0) { view.yv *= Math.exp(-dt * 12); view.pv *= Math.exp(-dt * 12); view.yaw += view.yv * dt; view.pitch += view.pv * dt; }
  else { const t = mode.strength === 0 ? .02 : .12; [view.yaw, view.yv] = CameraMath.damp(view.yaw, gy, view.yv, t, most, dt); [view.pitch, view.pv] = CameraMath.damp(view.pitch, gp, view.pv, t * 1.4, most, dt); }
  view.rate = Math.abs(view.yaw - was) / Math.max(dt, .001); view.body += (clamp(CameraMath.wrap(view.yaw), -1.6, 1.6) * .8 - view.body) * (1 - Math.exp(-dt * 10));
  const base = side > 0 ? 0 : Math.PI, p = people.get(me.id); if (s.shake === 'on' && p) view.bob = Math.abs(Math.cos(p.phase)) * .03 * p.pace;
  camera.position.copy(view.eye); camera.position.y += s.shake === 'on' ? view.bob : 0; camera.rotation.set(view.pitch, view.yaw + base, 0, 'YXZ'); const f = +(s.fov || 80), wide = camera.aspect > 1; const fov = wide ? f * .9 : Math.min(f + 12, 100); if (Math.abs(camera.fov - fov) > .1) { camera.fov = fov; camera.updateProjectionMatrix(); }
}

// ---- where to stand and when to let go
const plan = game.plan = { spot: null, tick: 0, side: 1, over: false, for: 0, launch: -1, mode: '' };
function readBall(dt, me, side) {
  const m = game.m, live = m.ball && m.stage === 'live' && m.ref && m.ref.hitter !== side && !me.hit; if (!live) { plan.spot = null; plan.for = 0; return; }
  if ((plan.for -= dt) > 0 && plan.launch === m.launch.id) return; plan.for = .1; plan.launch = m.launch.id; plan.spot = null; const mode = game.coach ? Coach.mode(game.coach) : 'any';
  if (game.coach && mode !== 'any') { const [spot, t] = Swing.meet(m.ball, me.pos, side, m.flight, me.hand, mode); if (spot) { plan.spot = spot; plan.tick = m.tick + t / STEP; plan.side = 1; plan.over = mode === 'air'; return; } }
  if (!m.drill && Brain.mates(m, me.pair).some(x => x !== me && x.brain.plan)) return; // the partner has it
  const o = Brain.option(m, me, side, m.ref.serving); if (o) { plan.spot = o.spot; plan.tick = o.tick; plan.side = (o.pos.x - o.spot.x) * side * me.hand >= 0 ? 1 : -1; plan.over = o.over; }
}

// ---- starting and stopping
export function stop() { game.kind = 'none'; game.m = game.coach = null; clearPeople(); hideMarks(); drawBall(null, null, 0, true); $('#where').className = ''; $('#power').style.opacity = 0; input.holding = null; }
function hideMarks() { for (const k in marks) marks[k].visible = false; zones.forEach(z => { z.visible = false; }); }
const NAMES = ['Nia', 'Tomás', 'Aiko', 'Leo', 'Marta', 'Sami', 'Vera', 'Hugo', 'Ines', 'Karim', 'Lena', 'Rui'];
export function startMatch(o) { // { seat, level, mate, format, deuce, styles, racket, assisted, hand, demo }
  stop(); const seed = (Math.random() * 2e9 | 0) + 1; let n = seed; const seats = [], pick = [...NAMES].sort(() => Math.random() - .5), styles = ['patient', 'net', 'smasher', 'lobber'], cols = ['sea', 'lime', 'coral', 'night', 'grape', 'snow'];
  for (let i = 1; i <= 4; i++) {
    const mine = !o.demo && i === o.seat, foe = i > 2; n = n * 48271 % 2147483647;
    const s = Match.seat(i, mine ? { human: true, hand: o.hand, assisted: o.assisted, name: 'you', feel: Racket.feel(o.racket), look: { racket: o.racket, face: 0 } } : { level: foe ? o.level : Math.max(1, o.mate || o.level), style: o.styles?.[foe ? i - 3 : 2] || styles[n % 4], name: pick[i], look: { face: n % 8, racket: { ...Racket.standard, shape: ['round', 'teardrop', 'diamond'][n % 3], colour: cols[n % 6], second: cols[(n >> 3) % 6], pattern: ['stripe', 'split', 'rings', 'wave'][(n >> 5) % 4] } } }); seats.push(s); if (mine) game.me = s;
  }
  if (o.demo) game.me = seats[0]; game.kind = o.demo ? 'demo' : 'match';
  game.m = Match.new({ seats, format: o.format || 'tiebreak', deuce: o.deuce || 'star', seed, strict: true, pace: o.assisted ? Config.Sim.assistedPace : 1, first: o.first || (Math.random() < .5 ? 1 : 2) });
  game.log = { perfect: 0, wonWith: {} }; setTrail(o.racket?.trail); view.eye.set(0, -9, 0); Match.start(game.m); if (o.demo) game.orbit = Math.random() * 6;
}
export function startDrill(id, o) {
  stop(); const me = Match.seat(2, { human: true, hand: o.hand, assisted: o.assisted, name: 'you', feel: Racket.feel(o.racket), look: { racket: o.racket, face: 0 } }); game.me = me; game.coach = Coach.new(me, (Math.random() * 2e9 | 0) + 1); game.kind = 'drill'; game.log = { perfect: 0, wonWith: {} }; setTrail(o.racket.trail); view.eye.set(0, -9, 0); Coach.start(game.coach, id, o.assisted); game.m = game.coach.m;
  const z = game.coach.drill.zone; if (z.length) { const w = z[1] - z[0]; zones[0].visible = true; zones[0].scale.set(w, z[3] - z[2], 1); zones[0].position.set((z[0] + z[1]) / 2, .009, -(z[2] + z[3]) / 2); if (z[0] > -5) { zones[1].visible = true; zones[1].scale.copy(zones[0].scale); zones[1].position.set(-zones[0].position.x, .009, zones[0].position.z); } }
}

// ---- what happened: sounds, sparks, words
const at3 = p => v3(p.x, p.y, p.z);
function events(list) {
  const m = game.m, me = game.me, demo = game.kind === 'demo', loud = demo ? .22 : 1;
  for (const e of list) {
    if (e.kind === 'swing') { const s = Match.find(m, e.by), p = people.get(e.by); if (p) { p.swing(e.name, e.time / m.pace, e.pos, e.side); if (e.time > .02) setTimeout(() => sound('whoosh', .22 * loud, at3(e.pos)), Math.max(0, (e.time / m.pace - .13) * 1000)); if (s === me && !demo) game.calm = Math.min(.3, e.time / m.pace + .1); } }
    else if (e.kind === 'whiff') { people.get(e.by)?.whiff(1); sound('whoosh', .35 * loud); if (e.by === me.id && !demo) emit('whiff'); }
    else if (e.kind === 'launch') { cutTrail(); if (e.by === 0) sound('drop', .8, at3(e.pos)); }
    else if (e.kind === 'hit') { const p = at3(e.pos), k = e.speed; sound(k > 20 ? 'hit3' : k > 11 ? 'hit2' : 'hit1', loud * clamp(.35 + k / 32, .35, 1), p, .97 + Math.random() * .06); if (Math.abs(e.timing) > .85 || e.stretch > .9) sound('frame', .35 * loud, p); ringAt(p, camera.position.clone().sub(p).normalize(), Math.abs(e.timing) < .3 ? '#d8ff3e' : '#fff', .12 + k * .012, .25); if (e.by === me.id && !demo) { if (Math.abs(e.timing) < .3) game.log.perfect++; navigator.vibrate?.(12); emit('hit', e); } }
    else if (e.kind === 'touch') {
      const p = at3(e.pos), n = at3(e.normal), k = clamp(e.speed / 13, 0, 1);
      if (e.surface === 'turf' || e.surface === 'floor') { sound('bounce' + (1 + Math.random() * 3 | 0), loud * (.15 + k * .8), p, .96 + Math.random() * .08); if (e.speed > 2) { puff(p, '#f2dfb4', 5, .5 + k, .009); ringAt(p, n, '#fff', .16 + k * .12, .35); } }
      else if (e.surface === 'glass') { sound('glass' + (1 + Math.random() * 2 | 0), loud * (.25 + k * .8), p); ringAt(p, n, '#bff3ff', .3 + k * .5, .5); }
      else if (e.surface === 'mesh') { sound('mesh', loud * (.25 + k * .7), p); ringAt(p, n, '#d5dde4', .25, .3); } else sound('net', loud * (.3 + k * .6), p);
    } else if (e.kind === 'point') { const arena = venueName() === 'arena', great = e.shots >= 8 || ['x3', 'x4', 'contrapared', 'recovery'].includes(e.name); if (arena) { sound(great ? 'cheer' : 'clap', loud * (great ? .8 : .45)); cheer(great ? 1 : .55); } if (!demo) { if (e.winner && e.by === me.id && e.name) game.log.wonWith[e.name] = true; emit('point', e); } }
    else if (e.kind === 'fault' && venueName() === 'arena') { sound('ooh', .25 * loud); if (!demo) emit('fault', e); }
    else if (e.kind === 'match') { if (demo) { setTimeout(() => game.kind === 'demo' && game.on.demo?.(), 2500); } else emit('match', e); }
    else if (!demo) emit(e.kind, e);
  }
}

export function frame(dt) {
  if (!game.paused) time += dt; clock += dt; drawWorld(dt, clock); const m0 = game.m; if (!m0) { if (game.stage3d) game.stage3d(dt, clock); listen(camera); renderer.render(scene, camera); return; }
  const me = game.me, demo = game.kind === 'demo', run = !game.paused || demo;
  if (run && !demo) {
    const [x, z] = wish(dt), side = Match.sideOf(game.m, me.pair), m = game.m, serving = m.stage === 'ready' || m.stage === 'drop', c = game.coach, walk = c ? !['serve', 'ask'].includes(c.state) : !(serving && Score.server(m.score) === me.id) && m.stage !== 'choose';
    let dx = x * side, dz = z * side; const calm = Math.hypot(dx, dz);
    // assisted: with no input your feet drift towards the ring, so a beginner can start with timing alone
    if (calm < .05 && me.assisted && plan.spot && walk && m.stage === 'live' && (!c || c.drill.group !== 'head')) { const gx = plan.spot.x - me.pos.x, gz = plan.spot.z - me.pos.z, d = Math.hypot(gx, gz), k = Math.min(1, d * 2.5) * (c ? .6 : .82); if (d > .08) { dx = gx / d * k; dz = gz / d * k; } }
    game.vx = (game.vx || 0) + (dx - (game.vx || 0)) * Math.min(1, dt * 13); game.vz = (game.vz || 0) + (dz - (game.vz || 0)) * Math.min(1, dt * 13); if (!walk) game.vx = game.vz = 0;
    const speed = P.speed * me.feel.reach * (me.hit ? .35 : 1); if (walk) me.pos = Walk.step(me.pos, game.vx * speed * dt, game.vz * speed * dt, side, m.stage === 'live' && !me.assisted ? .2 : .4);
    if (game.reset > 0 && !input.holding && (game.reset -= dt) <= 0) { game.order.aimX *= .3; game.order.aimZ = .55; }
  }
  if (run) { if (game.coach) { Coach.step(game.coach, dt); game.m = game.coach.m; events(Coach.drain(game.coach)); } else { Match.step(game.m, dt); events(Match.drain(game.m)); } }
  if (!game.m) return; const m = game.m, side = Match.sideOf(m, me.pair), seen = Match.seen(m), hidden = game.coach?.hidden, eye = hidden && !game.coach.judged ? game.lastSeen : seen; if (seen && !hidden) game.lastSeen = seen;
  if (run && !demo) readBall(dt, me, side);
  // people
  for (const [id, p] of people) if (!m.seats.includes(p.seat)) { p.remove(); people.delete(id); }
  for (const s of m.seats) {
    const p = person(s), ss = Match.sideOf(m, s.pair), base = ss > 0 ? 0 : Math.PI, own = p.own; let yaw, prep = null;
    if (own) { yaw = view.body + base; if (input.holding) { const amount = clamp((time - input.since) / P.chargeTime, .05, 1); prep = { amount, side: plan.spot ? plan.side : 1, name: input.holding === 'lob' ? 'lob' : plan.over ? 'bandeja' : input.holding === 'touch' || input.touch ? 'chiquita' : plan.side < 0 ? 'backhand' : 'forehand' }; } }
    else { const b = seen || { x: 0, z: 0 }, dx = b.x - s.pos.x, dz = b.z - s.pos.z, want = clamp(CameraMath.wrap(Math.atan2(-dx, -dz) - base), -1.5, 1.5) * .75; p.face = (p.face || 0) + (want - (p.face || 0)) * Math.min(1, dt * 7); yaw = base + p.face; const pl = s.brain?.plan; if (pl && m.ref && m.ref.hitter !== ss && m.stage === 'live') { const left = (pl.tick - m.tick) * STEP / m.pace; if (left < .6) prep = { amount: clamp(1 - left / .6, .05, .62), side: (pl.pos.x - pl.spot.x) * ss * s.hand >= 0 ? 1 : -1, name: pl.over ? 'bandeja' : (pl.pos.x - pl.spot.x) * ss * s.hand >= 0 ? 'forehand' : 'backhand' }; } }
    p.update(dt, s.pos, yaw, s.hand, prep, eye); if (p.stepped && run) sound('step' + (1 + Math.random() * 3 | 0), (own ? .16 : .1) * (demo ? .3 : 1) * clamp(p.stepped / 4, .3, 1), own ? null : v3(s.pos.x, 0, s.pos.z));
  }
  drawBall(seen ? at3(seen) : null, m.ball ? at3(m.ball.spin) : v3(), run ? dt * m.pace : 0, hidden && !game.coach?.judged);
  if (demo) { game.orbit = (game.orbit || 0) + dt * .045; const a = game.orbit; camera.fov = 48; camera.updateProjectionMatrix(); camera.position.set(Math.sin(a) * 3.4, 4.3 + Math.sin(a * 1.7) * .35, 13.2); const off = camera.aspect > 1.1 ? 3 : 0; camera.lookAt(0, .4, 0); camera.translateX(-off); hideMarks(); marks.shadow.visible = !!seen; }
  else {
    look(dt, me, side, m.stage === 'live' || m.stage === 'drop' || game.coach?.state === 'ask' || game.coach?.state === 'walk' || (m.stage === 'dead' && m.wait > 1.6) ? eye : null);
    const cue = me.assisted && game.settings.cue !== 'off', c = game.coach, ring = cue && plan.spot && !(c && c.drill.kind === 'read'); marks.stand.visible = marks.stand2.visible = !!ring;
    if (ring) { const left = (plan.tick - m.tick) * STEP - P.swingLead, near = Math.hypot(me.pos.x - plan.spot.x, me.pos.z - plan.spot.z) < .55, now = Math.abs(left) < .09; marks.stand.position.set(plan.spot.x, .014, plan.spot.z); marks.stand2.position.copy(marks.stand.position); marks.stand2.scale.setScalar(.37 + clamp(left, 0, 1.2) * .85); marks.stand2.visible = left < 1.2 && left > -.1; marks.stand.material.color.set(now ? '#fff' : near ? '#d8ff3e' : '#ffb03a'); }
    const show = me.assisted && input.holding && m.stage !== 'ready'; marks.aim.visible = marks.aimDot.visible = !!show; if (show) { const o = game.order, x = m.stage === 'drop' ? null : o.aimX * 4.3; let px, pz; if (x === null) { const box = (Score.fromRight(m.score) ? -1 : 1) * side, wide = clamp(.5 + o.aimX * side * box * .5, 0, 1); px = box * (.6 + 3.8 * wide); pz = -side * clamp(5.2 + (o.aimZ - .5) * 1.6, 3.5, 6.5); } else { px = x * side; pz = -side * clamp(input.holding === 'touch' || input.touch ? 1.6 + o.aimZ * 2.6 : 7.4 + (o.aimZ - .5) * 4, 1.2, 9.3); } marks.aim.position.set(px, .016, pz); marks.aimDot.position.copy(marks.aim.position); }
    const g = c?.ghost; marks.ghost.visible = !!g; if (g) marks.ghost.position.set(g.spot.x, .016, g.spot.z); if (c?.state === 'rest' && c.drill.kind === 'decide') marks.ghost.visible = false;
    const pw = $('#power'); if (input.holding) { pw.style.opacity = 1; pw.firstElementChild.style.transform = `scaleX(${clamp((time - input.since) / P.chargeTime, 0, 1)})`; } else pw.style.opacity = 0;
    $('#shade').style.opacity = game.settings.vignette === 'on' ? clamp((view.rate - 1.5) / 4, 0, .78) : 0;
    let w = ''; if (seen && !hidden && m.stage === 'live') { const l = camera.worldToLocal(at3(seen)), q = at3(seen).project(camera); if (l.z > 0 || Math.abs(q.x) > 1) w = l.x > 0 ? 'r' : 'l'; } $('#where').className = w;
  }
  emit('frame', dt); if (game.blind) return; listen(camera); renderer.render(scene, camera);
}
