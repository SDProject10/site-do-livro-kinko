// Controller, made for the PS5 DualSense (Xbox and others work too). On court it plays; with a menu or a question open it moves between the buttons.
import { game, input, press, release, aimBy } from './play.js';
import { wake } from './assets.js';
const $ = s => document.querySelector(s), root = document.documentElement, menu = $('#menu'), ask = $('#ask');
const CROSS = 0, CIRCLE = 1, SQUARE = 2, TRIANGLE = 3, L1 = 4, R1 = 5, L2 = 6, R2 = 7, OPTIONS = 9, UP = 12, DOWN = 13, LEFT = 14, RIGHT = 15;
// Some browsers hand over a DualSense in its own order instead of the standard one
const RAW = [1, 2, 0, 3, 4, 5, 6, 7, 8, 9], HAT = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
function read() {
  let g = null; try { const all = [...(navigator.getGamepads?.() || [])].filter(p => p && p.connected !== false && p.buttons.length > 9); g = all.find(p => p.index === last) || all[0]; } catch {} // a page may be forbidden to see controllers
  if (!g) return null;
  const b = g.buttons.map(x => x.pressed || x.value > .35), a = g.axes, sony = /054c|dualsense|dualshock|wireless controller/i.test(g.id);
  if (g.mapping === 'standard' || !sony) return { g, sony, b, lx: a[0] || 0, ly: a[1] || 0, rx: a[2] || 0, ry: a[3] || 0 };
  const m = RAW.map(i => b[i]), h = a.length > 9 ? HAT[Math.round((a[9] + 1) * 3.5)] : null; if (h && a[9] <= 1.05) { m[UP] = h[1] < 0; m[DOWN] = h[1] > 0; m[LEFT] = h[0] < 0; m[RIGHT] = h[0] > 0; }
  return { g, sony, b: m, lx: a[0] || 0, ly: a[1] || 0, rx: a[2] || 0, ry: a[5] || 0 };
}
// a stick at rest is never exactly 0: nothing below the edge, then smoothly up from 0
const stick = (x, y, edge, curve) => { const d = Math.hypot(x, y); if (d < edge) return [0, 0]; const k = Math.min(1, (d - edge) / (.95 - edge)) ** curve / d; return [x * k, y * k]; };
let last = -1, was = [], known = null, mode = '', way = 0, again = 0, spot = '';

// ---- moving between buttons
const name = e => e.id || Object.values(e.dataset).join('|'), shown = box => [...box.querySelectorAll('button,select')].filter(e => !e.disabled && e.getClientRects().length);
const focus = e => { if (!e) return; e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); spot = name(e); };
function current(box) {
  const now = document.activeElement; if (box.contains(now) && !now.disabled && now !== box) return now;
  const all = shown(box), e = all.find(x => name(x) === spot) || all.find(x => x.matches('.go,.main')) || all.find(x => !x.matches('.back')) || all[0]; focus(e); return e;
}
function step(box, dx, dy) {
  const from = current(box); if (!from) return; const r = from.getBoundingClientRect(); let best = null, least = 1e9;
  for (const e of shown(box)) {
    if (e === from) continue; const q = e.getBoundingClientRect(), ahead = dx ? (dx > 0 ? q.left - r.right : r.left - q.right) : dy > 0 ? q.top - r.bottom : r.top - q.bottom; if (ahead < -6) continue;
    const gap = dx ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right), off = dx ? Math.abs(q.top + q.height / 2 - r.top - r.height / 2) : Math.abs(q.left - r.left);
    if (dx && gap > 0) continue; const score = Math.max(0, ahead) + gap * 3 + off * .15; if (score < least) { least = score; best = e; }
  }
  if (best) focus(best); else if (dy) scroller(box).scrollBy({ top: dy * 160, behavior: 'smooth' });
}
const scroller = box => box.querySelector('.card') || box;
function pick(e) {
  if (!e) return; spot = name(e); if (e.tagName !== 'SELECT') return e.click();
  e.selectedIndex = (e.selectedIndex + 1) % e.options.length; e.dispatchEvent(new Event('change', { bubbles: true })); // each press shows the next choice
}

// ---- every frame
function let_go() { if (input.holding) input.holding = null; input.px = input.pz = 0; input.touch = input.lookBack = false; }
function use(p) {
  if (input.pad) return; input.pad = true; root.classList.add('pad'); if (document.pointerLockElement) document.exitPointerLock();
  const s = p.sony || !/xbox|045e|xinput/i.test(p.g.id); root.dataset.pad = s ? 'ps' : 'xbox';
}
export function hands() { input.pad = false; root.classList.remove('pad'); } // a finger, the mouse or a key was used
input.poll = dt => {
  const p = read(); if (!p) { if (known) { known = null; was = []; const playing = input.pad && !game.paused; let_go(); hands(); if (playing) game.on.menu?.(); } return; } // the controller went away: stop the match
  known = p.g; last = p.g.index; const hit = i => p.b[i] && !was[i], up = i => !p.b[i] && was[i], [lx, ly] = stick(p.lx, p.ly, .14, 1), [rx, ry] = stick(p.rx, p.ry, .12, 1.5);
  if (p.b.some((x, i) => x && !was[i]) || lx || ly || rx || ry) use(p);
  if (p.b.some((x, i) => x && !was[i])) wake();
  const box = !menu.hidden ? menu : !ask.hidden && shown(ask).length ? ask : null, now = box ? 'menu' : 'court';
  if (now !== mode) { if (mode) let_go(); mode = now; way = 0; if (box !== menu) spot = ''; if (!box && input.pad) document.activeElement?.blur?.(); }
  if (box) {
    if (input.pad) {
      const e = current(box), dx = (p.b[RIGHT] ? 1 : 0) - (p.b[LEFT] ? 1 : 0) || (Math.abs(lx) > .5 && Math.abs(lx) > Math.abs(ly) ? Math.sign(lx) : 0), dy = dx ? 0 : (p.b[DOWN] ? 1 : 0) - (p.b[UP] ? 1 : 0) || (Math.abs(ly) > .5 ? Math.sign(ly) : 0), to = dx * 2 + dy;
      if (to !== way) { way = to; again = .38; if (to) step(box, dx, dy); } else if (to && (again -= dt) <= 0) { again = .13; step(box, dx, dy); }
      if (ry) scroller(box).scrollTop += ry * dt * 900;
      if (hit(CROSS)) pick(e); else if (hit(CIRCLE) && box === menu) menu.querySelector('.back,[data-act=home],[data-act=resume]')?.click();
      else if (hit(OPTIONS)) { const go = menu.querySelector('[data-act=resume]'); go && box === menu ? go.click() : game.on.menu?.(); }
    }
  } else if (!game.paused) {
    input.px = lx; input.pz = ly; if (rx || ry) aimBy(rx * dt * 2.6, ry * dt * 2.6);
    for (const [i, kind] of [[R2, 'hit'], [CROSS, 'hit'], [R1, 'lob'], [TRIANGLE, 'lob'], [SQUARE, 'touch']]) { if (hit(i) && !input.holding) { press(kind); if (input.holding) input.by = i; } else if (up(i) && input.holding && input.by === i) release(); }
    if (hit(L2) || up(L2)) input.touch = p.b[L2]; if (hit(L1) || up(L1)) input.lookBack = p.b[L1];
    if (hit(OPTIONS)) game.on.menu?.();
  }
  was = p.b.slice();
};
// a short knock in the hands when you hit: a clean one is sharp, a bad one is dull
input.knock = (speed, clean) => { if (!input.pad || !known) return; try { known.vibrationActuator?.playEffect?.('dual-rumble', { duration: clean ? 55 : 110, strongMagnitude: clean ? Math.min(.8, speed / 32) : .35, weakMagnitude: clean ? .7 : .1 })?.catch?.(() => {}); } catch {} };
for (const t of ['pointerdown', 'keydown']) addEventListener(t, e => { if (e.isTrusted) hands(); }, true);
