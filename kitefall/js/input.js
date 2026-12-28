// Keyboard + mouse, gamepad, and touch, folded into one state object.
export const DEFAULT_KEYS = { KeyW: 'up', ArrowUp: 'up', KeyS: 'dn', ArrowDown: 'dn', KeyA: 'lt', ArrowLeft: 'lt', KeyD: 'rt', ArrowRight: 'rt', ShiftLeft: 'swing', ShiftRight: 'swing', Space: 'jump', KeyC: 'dive', KeyE: 'launch', KeyF: 'strike', KeyR: 'shoot', KeyQ: 'finish', KeyG: 'gadget', KeyT: 'link', KeyH: 'heal', KeyX: 'trick', KeyJ: 'attack', Digit1: 'p1', Digit2: 'p2', Digit3: 'p3', Digit4: 'p4', KeyV: 'surge', KeyM: 'map', Escape: 'pause', KeyP: 'pause', Tab: 'map', Enter: 'ok' };
export class Input {
  constructor(el, sens) {
    this.s = { mx: 0, my: 0, yaw: 0 }; this.k = {}; this.pr = {}; this.dx = this.dy = 0; this.sens = sens; this.el = el; this.active = false; this.device = 'keys'; this.touch = { mx: 0, my: 0 }; this.pad = {}; this.edge = 0;
    this.map = { ...DEFAULT_KEYS };
    addEventListener('keydown', e => { if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; } const a = this.map[e.code]; if (!a) return; if (this.active || a === 'pause' || a === 'map') { if (e.code !== 'Escape') e.preventDefault(); } this.device = 'keys'; if (!e.repeat) this.down(a); });
    addEventListener('keyup', e => { const a = this.map[e.code]; if (a) this.up(a); }); addEventListener('blur', () => { this.k = {}; this.edge = 0; });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('mousedown', e => { if (!this.active) return; this.lock(); this.device = 'keys'; this.down(e.button === 2 ? 'swing' : e.button === 1 ? 'strike' : 'attack'); if (e.button === 1) e.preventDefault(); });
    addEventListener('mouseup', e => this.up(e.button === 2 ? 'swing' : e.button === 1 ? 'strike' : 'attack'));
    addEventListener('mousemove', e => { if (!this.active) return; const l = document.pointerLockElement, big = v => Math.max(-250, Math.min(250, v || 0)); this.dx += big(e.movementX); this.dy += big(e.movementY);
      // without mouse capture, holding the cursor at a side turns the view; it must first have been away from the sides, so a click on a menu there does not count
      const u = e.clientX / innerWidth, side = u < 0.05 ? (u - 0.05) / 0.05 : u > 0.95 ? (u - 0.95) / 0.05 : 0; if (!side) this.free = true; this.edge = l || !this.free ? 0 : side; });
    document.documentElement.addEventListener('mouseleave', () => { this.edge = 0; });
    document.addEventListener('pointerlockchange', () => { if (document.pointerLockElement && !this.active) { document.exitPointerLock(); return; } if (!document.pointerLockElement && this.active && this.wasLocked) { this.wasLocked = false; this.onUnlock?.(); } if (document.pointerLockElement) { this.wasLocked = true; this.edge = 0; } });
  }
  /* key binding: one main key per action; taking a key that is in use swaps the two actions */
  keyOf(a) { return Object.keys(this.map).find(c => this.map[c] === a); }
  rebind(a, code) { const old = this.keyOf(a), b = this.map[code]; if (b === a || b === 'pause' || b === 'ok') return; delete this.map[old]; if (b) this.map[old] = b; this.map[code] = a; this.k = {}; this.custom = true; }
  binds() { return this.custom ? { ...this.map } : null; }
  setBinds(m) { this.map = m ? { ...m, Escape: 'pause', Enter: 'ok' } : { ...DEFAULT_KEYS }; this.custom = !!m; this.k = {}; }
  // forget the mouse whenever play starts or stops
  still() { this.dx = this.dy = this.edge = 0; this.free = false; }
  // browsers refuse to capture the mouse again right after Escape, so a refusal is tried once more a moment later, and on every click
  lock(again = true) {
    if (document.pointerLockElement || this.device === 'touch') return; const no = () => { if (again) setTimeout(() => { if (this.active) this.lock(false); }, 1400); };
    try { this.el.requestPointerLock()?.catch?.(no); } catch { no(); }
  }
  unlock() { this.wasLocked = false; if (document.pointerLockElement) document.exitPointerLock(); }
  down(a) { if (!this.k[a]) this.pr[a] = true; this.k[a] = true; }
  up(a) { this.k[a] = false; }
  setupTouch(root) {
    const st = root.querySelector('#stick'), nub = root.querySelector('#nub'); let sid = null, lid = null, lx = 0, ly = 0, ox = 0, oy = 0;
    this.el.addEventListener('touchstart', e => { this.device = 'touch'; document.body.classList.add('touch'); e.preventDefault(); for (const t of e.changedTouches) if (t.clientX < innerWidth * 0.42 && sid === null) { sid = t.identifier; ox = t.clientX; oy = t.clientY; st.style.cssText = `left:${ox - 60}px;top:${oy - 60}px;bottom:auto`; } else if (lid === null) { lid = t.identifier; lx = t.clientX; ly = t.clientY; } }, { passive: false });
    this.el.addEventListener('touchmove', e => { e.preventDefault(); for (const t of e.changedTouches) { if (t.identifier === sid) { let x = (t.clientX - ox) / 52, y = (t.clientY - oy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.touch.mx = x; this.touch.my = -y; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; } else if (t.identifier === lid) { this.dx += (t.clientX - lx) * 2.4; this.dy += (t.clientY - ly) * 2; lx = t.clientX; ly = t.clientY; } } }, { passive: false });
    const end = e => { for (const t of e.changedTouches) { if (t.identifier === sid) { sid = null; this.touch.mx = this.touch.my = 0; nub.style.transform = ''; st.style.cssText = ''; } if (t.identifier === lid) lid = null; } }; this.el.addEventListener('touchend', end); this.el.addEventListener('touchcancel', end);
    document.querySelectorAll('[data-a]').forEach(b => { b.addEventListener('touchstart', e => { e.preventDefault(); this.down(b.dataset.a); b.classList.add('on'); }, { passive: false }); const u = e => { e.preventDefault(); this.up(b.dataset.a); b.classList.remove('on'); }; b.addEventListener('touchend', u); b.addEventListener('touchcancel', u); });
  }
  // L1 held turns the four face buttons into powers, and still throws the net when tapped alone; both sticks pressed is Stormheart
  padKey(i, p, B, X) {
    if (i === 4) { if (p) { this.mod = true; this.modUsed = false; } else { this.mod = false; if (!this.modUsed) { this.down(B[4]); this.up(B[4]); } } return; }
    if (this.mod && p && X[i]) { this.modUsed = true; this.down(X[i]); return; } if (!p && X[i]) this.up(X[i]);
    if (p && (i === 10 && this.pad[11] || i === 11 && this.pad[10])) { this.k.trick = this.k.finish = false; this.down('surge'); return; } if (!p && (i === 10 || i === 11)) this.up('surge');
    p ? this.down(B[i]) : this.up(B[i]);
  }
  read(dt) {
    const k = this.k, s = this.s; let mx = (k.rt ? 1 : 0) - (k.lt ? 1 : 0), my = (k.up ? 1 : 0) - (k.dn ? 1 : 0); const l = Math.hypot(mx, my); if (l > 1) { mx /= l; my /= l; }
    if (this.touch.mx || this.touch.my) { mx = this.touch.mx; my = this.touch.my; }
    let gx = 0, gy = 0; let gp = null; try { gp = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected && g.mapping === 'standard'); } catch { /* blocked in some frames */ }
    if (gp) {
      const dz = v => (Math.abs(v) < 0.16 ? 0 : (v - Math.sign(v) * 0.16) / 0.84); const ax = gp.axes.map(dz); if (ax[0] || ax[1]) { mx = ax[0]; my = -ax[1]; this.device = 'pad'; } gx = ax[2] * Math.abs(ax[2]); gy = ax[3] * Math.abs(ax[3]);
      const X = { 2: 'p1', 0: 'p2', 1: 'p3', 3: 'p4' }, B = { 0: 'jump', 1: 'dive', 2: 'attack', 3: 'strike', 4: 'gadget', 5: 'shoot', 6: 'launch', 7: 'swing', 8: 'map', 9: 'pause', 10: 'trick', 11: 'finish', 12: 'heal', 13: 'link' };
      for (const i in B) { const p = gp.buttons[i]?.pressed || (gp.buttons[i]?.value || 0) > 0.4; if (p !== !!this.pad[i]) { this.pad[i] = p; if (p) this.device = 'pad'; this.padKey(+i, p, B, X); } }
    }
    this.lx = this.dx * 0.0022 * this.sens + gx * dt * 3.4 + this.edge * dt * 1.6; this.ly = this.dy * 0.0019 * this.sens + gy * dt * 2.3; this.dx = this.dy = 0;
    s.mx = mx; s.my = my; for (const a of ['swing', 'jump', 'dive', 'launch', 'strike', 'shoot', 'finish', 'gadget', 'link', 'heal', 'trick', 'attack', 'map', 'pause', 'ok', 'p1', 'p2', 'p3', 'p4', 'surge']) { s[a] = !!k[a]; s[a + 'P'] = !!this.pr[a]; } s.dodgeP = s.diveP; this.pr = {}; return s;
  }
}
