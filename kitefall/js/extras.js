// Everything around the game: achievements, first-time lessons, key binding, comfort settings, controller menus and rumble.
import { DEFAULT_KEYS } from './input.js';
const $ = s => document.querySelector(s), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
export const keyName = c => !c ? '-' : ({ ShiftLeft: 'Shift', ShiftRight: 'Right Shift', ControlLeft: 'Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Alt', AltRight: 'Right Alt', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', CapsLock: 'Caps Lock' })[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');

export const ACHIEVEMENTS = [
  ['first', 'First light', 'Finish the first chapter', c => c.save.ch >= 1], ['gantry', 'Not that heavy', 'Bring down the Gantry', c => c.save.ch >= 4],
  ['family', 'One of the family', 'Fight beside the Anormal Family', c => (c.save.arc || 0) >= 1], ['end', 'Rewritten', 'See the story through to its ending', c => !!c.save.world],
  ['kite1', 'Kite runner', 'Find a lost kite', c => c.save.kites.length >= 1], ['kites', 'Every last string', 'Find all 30 lost kites', c => c.save.kites.length >= 30],
  ['race', 'On the line', 'Finish a line race', c => Object.keys(c.save.races).length >= 1], ['gold', 'Gold thread', 'Win gold in a line race', c => Object.values(c.save.races).some(r => /gold/i.test(r.m || r.md || r.medal || ''))],
  ['clean', 'Clean hands', 'Let go of the cable at the perfect moment 10 times', c => c.n.perfect >= 10], ['far', 'Commuter', 'Swing on 500 cables', c => c.n.attach >= 500],
  ['trick', 'Show-off', 'Land 25 air tricks', c => c.n.trick >= 25], ['fall', 'No stairs needed', 'Fall more than 150 metres and walk away', c => c.n.fall >= 150],
  ['ko', 'Pest control', 'Knock out 50 Magpies', c => c.n.ko >= 50], ['ko2', 'Empty nest', 'Knock out 300 Magpies', c => c.n.ko >= 300],
  ['combo', 'Keep it going', 'Reach a 30-hit combo', c => c.combat.best >= 30], ['link', 'Tied up', 'Tie 20 Magpies with cable links', c => c.n.link >= 20],
  ['lift', 'Valet parking', 'Lift a car', c => c.n.lift >= 1], ['throw', 'Return to sender', 'Throw 15 cars', c => c.n.throw >= 15], ['boom', 'Insurance claim', 'Blow up 10 cars', c => c.n.boom >= 10],
  ['storm', 'Stormheart', 'Let the storm out', c => c.n.surge >= 1], ['level', 'Local legend', 'Reach level 7', c => c.story.level() >= 7],
];
// shown once each, only when the moment is right; `done` counts go up when the player does the thing
const LESSONS = [
  { id: 'lift', done: 'lift', when: c => c.pl.state === 'ground' && !c.combat.active && !!c.traffic.hint, text: 'You are strong enough for this. Aim at the car and press {link} to lift it.' },
  { id: 'throw', done: 'throw', when: c => !!c.traffic.held, text: 'Look where you want it to go, then press {link} again to throw.' },
  { id: 'punch', done: 'punch', when: c => c.pl.state === 'ground' && !c.combat.active && !!c.traffic.hint && c.n.throw > 0, text: 'Cars can be punched too. Stand close and press {attack} three times. Step back if it catches fire.' },
  { id: 'link', done: 'link', when: c => c.combat.active && c.n.ko >= 3, text: 'Aim at a Magpie and press {link}, then aim at a wall, an object or another Magpie and press {link} again to tie them together.' },
  { id: 'power', done: 'power', when: c => c.combat.active && c.n.ko >= 6, text: 'Storm powers are on {powers}. Try {p1}: it jumps from one Magpie to the next.' },
  { id: 'surge', done: 'surge', when: c => c.combat.active && c.combat.storm.charge >= 100, text: 'The kite is full. Press {surge} to let the storm out.' },
  { id: 'heal', done: 'heal', when: c => c.combat.active && c.combat.hp < c.combat.maxHp * 0.45 && c.combat.focus >= 50, text: 'You are hurt. Press {heal} to turn focus into health.' },
  { id: 'clean', done: 'perfect', when: c => c.pl.state === 'swing' && c.n.attach > 25, text: 'Let go of the cable just as you start to rise. A clean release throws you further.' },
];
export const CONTROLS = [
  ['Move forward', 'up', '', 'Left stick'], ['Move back', 'dn', '', ''], ['Move left', 'lt', '', ''], ['Move right', 'rt', '', ''],
  ['Swing or sprint (hold)', 'swing', 'Right mouse', 'R2'], ['Jump, zip in the air', 'jump', '', 'Cross'], ['Point launch', 'launch', '', 'L2'], ['Dive, dodge', 'dive', '', 'Circle'], ['Air trick (hold)', 'trick', '', 'L3'],
  ['Attack, hold to launch, punch a car', 'attack', 'Left mouse', 'Square'], ['Cable strike', 'strike', 'Middle mouse', 'Triangle'], ['Cable shot', 'shoot', '', 'R1'], ['Cable link, lift and throw a car', 'link', '', 'D-pad down'], ['Net burst', 'gadget', '', 'L1'], ['Finisher', 'finish', '', 'R3'], ['Heal with focus', 'heal', '', 'D-pad up'],
  ['Thunderclap', 'p1', '', 'L1 + Square'], ['Live wire', 'p2', '', 'L1 + Cross'], ['Skyfall', 'p3', '', 'L1 + Circle'], ['Reel in', 'p4', '', 'L1 + Triangle'], ['Stormheart, when the kite is full', 'surge', '', 'L3 + R3'], ['Map', 'map', '', 'Share'],
];

export class Extras {
  constructor(o) {
    Object.assign(this, o); const s = this.save; this.n = s.n = Object.assign({ perfect: 0, attach: 0, trick: 0, fall: 0, ko: 0, link: 0, lift: 0, throw: 0, punch: 0, boom: 0, surge: 0, power: 0, heal: 0 }, s.n); s.ach ||= {}; s.taught ||= {}; s.opt = Object.assign({ fov: 0, shake: 1, blur: true, subs: 1, hints: true, rumble: true }, s.opt);
    this.t = 0; this.tipT = 0; this.gap = 8; this.top = null; this.show = []; this.showT = 0; this.pad = {};
    const tap = (ob, m, f) => { const q = ob[m]; ob[m] = (...a) => { const r = q.apply(ob, a); if (this.mode() === 'play') f(r, ...a); return r; }; }, up = k => { this.n[k]++; this.dirty = true; };
    tap(this.combat, 'onDown', () => up('ko')); tap(this.traffic, 'hook', () => up('lift')); tap(this.traffic, 'throw', () => up('throw')); tap(this.traffic, 'punch', () => up('punch')); tap(this.traffic, 'explode', () => up('boom')); tap(this.combat, 'doLink', () => { if (this.wasLink && !this.combat.link) up('link'); }); tap(this.combat.storm, 'spend', () => up('power')); tap(this.combat.storm, 'ignite', () => up('surge')); tap(this.combat, 'shake', (_, a) => this.rumble(a));
    if (globalThis.desktop?.quit) { $('#quit').hidden = false; $('#quit').onclick = () => { this.persist(); globalThis.desktop.quit(); }; }
    this.wasLink = null; this.lastHp = this.combat.hp; this.tabs(); this.options(); this.input.setBinds(s.binds); this.controls(); this.apply();
  }
  event(e) { if (this.mode() !== 'play') return; const n = this.n; if (e.type === 'attach') n.attach++; else if (e.type === 'release' && e.perfect) n.perfect++; else if (e.type === 'trickEnd') n.trick++; else return; this.dirty = true; }
  rumble(a) { if (!this.save.opt.rumble || this.input.device !== 'pad' || !(a > 0.12)) return; try { const g = [...navigator.getGamepads()].find(q => q?.connected); g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: 90 + 220 * Math.min(1, a), strongMagnitude: Math.min(1, a), weakMagnitude: Math.min(1, a * 0.7) })?.catch?.(() => {}); } catch { /* no rumble here */ } }
  update(dt) {
    const c = this.combat, p = this.pl; if (this.mode() !== 'play') { $('#tip').hidden = true; return; }
    // the longest drop, counted only when it ends on something other than water or a cable
    if (p.state === 'air') { if (this.top == null || p.p.y > this.top) this.top = p.p.y; } else { if (this.top != null && ['ground', 'perch'].includes(p.state) && p.p.y > -1) { const f = this.top - p.p.y; if (f > this.n.fall) { this.n.fall = Math.round(f); this.dirty = true; } } this.top = null; }
    this.wasLink = c.link; if (c.active && c.hp > this.lastHp + 12) { this.n.heal++; this.dirty = true; } this.lastHp = c.hp;
    if ((this.t += dt) > 0.5) { this.t = 0; for (const [id, name, , ok] of ACHIEVEMENTS) if (!this.save.ach[id] && ok(this)) { this.save.ach[id] = Date.now(); this.dirty = true; this.show.push(name); globalThis.desktop?.achieve?.(id); } if (this.dirty) { this.dirty = false; this.persist(); } }
    const A = $('#ach'); if (this.showT > 0) { if ((this.showT -= dt) <= 0) A.classList.remove('on'); } else if (this.showT > -0.5) this.showT -= dt; else if (this.show.length) { $('#ach b').textContent = this.show.shift(); A.classList.add('on'); this.showT = 4; this.snd.play('done'); }
    const tip = $('#tip'); if (!this.save.opt.hints) { tip.hidden = true; return; }
    if (this.tip) { const L = this.tip; if (this.n[L.done] > this.from) { this.save.taught[L.id] = 2; this.dirty = true; this.tip = null; this.gap = 6; tip.hidden = true; } else if ((this.tipT -= dt) <= 0) { this.save.taught[L.id] = (this.save.taught[L.id] || 0) + 1; this.dirty = true; this.tip = null; this.gap = 25; tip.hidden = true; } else { const t = this.fmt(L.text); if (tip.textContent !== t) tip.textContent = t; tip.hidden = false; } return; }
    if ((this.gap -= dt) > 0) return; for (const L of LESSONS) if ((this.save.taught[L.id] || 0) < 2 && !this.n[L.done] && L.when(this)) { this.tip = L; this.from = this.n[L.done]; this.tipT = 13; break; }
  }
  /* menus */
  tabs() { const B = [...document.querySelectorAll('[data-tab]')], go = k => { B.forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === k)); document.querySelectorAll('[data-panel]').forEach(p => { p.hidden = p.dataset.panel !== k; }); if (k === 'ach') this.list(); }; B.forEach(b => { b.onclick = () => { this.snd.play('ui'); go(b.dataset.tab); }; }); this.go = go; go('city'); }
  list() { const L = $('#achl'); L.replaceChildren(); let k = 0; for (const [id, name, text] of ACHIEVEMENTS) { const on = !!this.save.ach[id]; if (on) k++; const d = el('li', on ? 'on' : ''); d.append(el('b', '', name), el('span', '', text), el('small', '', on ? 'Done' : 'Not yet')); L.append(d); } $('#achn').textContent = `${k} of ${ACHIEVEMENTS.length}`; }
  options() {
    const o = this.save.opt; for (const [id, k] of [['#o-fov', 'fov'], ['#o-shake', 'shake'], ['#o-subs', 'subs'], ['#o-blur', 'blur'], ['#o-hints', 'hints'], ['#o-rumble', 'rumble']]) { const e = $(id), box = e.type === 'checkbox'; box ? e.checked = o[k] : e.value = o[k]; e.oninput = () => { o[k] = box ? e.checked : +e.value; if (k === 'hints' && o[k]) this.save.taught = {}; this.apply(); this.persist(); }; }
    let armed = 0; const w = $('#wipe'); w.onclick = () => { if (Date.now() - armed < 4000) { this.wipe(); return; } armed = Date.now(); w.firstChild.textContent = 'Press again to erase everything'; setTimeout(() => { w.firstChild.textContent = 'Erase saved progress'; }, 4000); };
  }
  apply() { document.documentElement.style.setProperty('--subs', this.save.opt.subs); }
  controls() {
    const D = $('#keys'); D.replaceChildren(); const I = this.input;
    for (const [label, a, mouse, pad] of CONTROLS) { const b = el('button', 'key', keyName(I.keyOf(a))); b.type = 'button'; b.setAttribute('aria-label', `${label}: ${b.textContent}. Press to change`); b.onclick = () => { D.querySelectorAll('.wait').forEach(q => { q.classList.remove('wait'); }); b.classList.add('wait'); b.textContent = 'Press a key'; I.capture = code => { if (code && code !== 'Escape' && code !== 'Enter') { I.rebind(a, code); this.save.binds = I.binds(); this.persist(); } this.controls(); this.relabel?.(); [...D.querySelectorAll('.key')][CONTROLS.findIndex(q => q[1] === a)]?.focus(); }; }; const d1 = el('dd'); d1.append(b); if (mouse) d1.append(el('small', '', mouse)); D.append(el('dt', '', label), d1, el('dd', '', pad)); }
    $('#keyreset').onclick = () => { I.setBinds(null); delete this.save.binds; this.persist(); this.controls(); this.relabel?.(); };
  }
  // a controller can work every menu: stick or D-pad to move, Cross to press, Circle to go back
  menuPad(dt) {
    const m = this.mode(); if (m === 'play' || m === 'load') { this.held = true; return; } let g; try { g = [...navigator.getGamepads()].find(q => q?.connected && q.mapping === 'standard'); } catch { return; } if (!g) return;
    const on = i => !!g.buttons[i]?.pressed, x = (on(15) || g.axes[0] > 0.55 ? 1 : 0) - (on(14) || g.axes[0] < -0.55 ? 1 : 0), y = (on(13) || g.axes[1] > 0.55 ? 1 : 0) - (on(12) || g.axes[1] < -0.55 ? 1 : 0), a = on(0), b = on(1); if (this.held) { if (!x && !y && !a && !b) this.held = false; return; }
    const S = document.querySelector('.screen:not([hidden])'); if (!S) return; const F = [...S.querySelectorAll('button,input')].filter(e => e.offsetParent && !e.disabled), cur = F.includes(document.activeElement) ? document.activeElement : null;
    this.rep = (this.rep || 0) - dt; if (!x && !y) this.rep = 0; else if (this.rep <= 0) { this.rep = this.moved ? 0.13 : 0.34; this.moved = true; if (!cur) F[0]?.focus(); else if (x && cur.type === 'range') { cur.value = +cur.value + x * (+cur.step || 1); cur.dispatchEvent(new Event('input')); } else { const r = cur.getBoundingClientRect(), X = r.left + r.width / 2, Y = r.top + r.height / 2; let best = null, s = 1e9; for (const e of F) { if (e === cur) continue; const q = e.getBoundingClientRect(), dx = q.left + q.width / 2 - X, dy = q.top + q.height / 2 - Y, al = dx * x + dy * y, si = Math.abs(dx * y) + Math.abs(dy * x); if (al < 6) continue; const k = al + si * 2.2; if (k < s) { s = k; best = e; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); } } } if (!x && !y) this.moved = false;
    if (a && !this.pad.a) { if (!cur) F[0]?.focus(); else cur.click(); } if (b && !this.pad.b && m !== 'menu') this.back(); this.pad.a = a; this.pad.b = b;
  }
}
