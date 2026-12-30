// Menus (never more than two levels deep), scoreboard, cards at the end, and what is kept on this device.
import { THREE, v3, clamp, wake, sound, setVolume, ambience, rgb } from './assets.js';
import { scene, camera, setVenue, venueName, setQuality, marks, cheer, scoreCube } from './world.js';
import { makeRacket } from './people.js';
import { game, input, startMatch, startDrill, stop, press, begin, endScene } from './play.js';
import { plain } from './luau.js';
import { Words, Profile, Racket, Drills, Score, Match, Coach, Venues, Cinema } from './shared.js';
const $ = s => document.querySelector(s), menu = $('#menu'), HOT = window.claude?.hot;
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let raw = null; try { raw = JSON.parse(localStorage.getItem('padel-profile')); } catch {}
if (!raw) { const l = (navigator.language || 'en').slice(0, 2); raw = { settings: { language: ['pt', 'es'].includes(l) ? l : 'en' } }; }
export const me = Profile.clean(raw);
const setup = { level: 1, format: 'tiebreak', deuce: 'star', seat: 1, venue: 'sunset', ...(raw.setup || {}) }; let cup = raw.cup || 0;
const day = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5); };
Profile.today(me, day());
export function save() { try { localStorage.setItem('padel-profile', JSON.stringify({ ...plain(me), setup, cup })); } catch {} }
const T = k => esc(Words.get(k, me.settings.language)), W = k => Words.get(k, me.settings.language), on = id => W(id === 'star' ? 'star_' : id);
const STAR = '<path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.2L12 18l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/>', stars = n => [0, 1, 2].map(i => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}">${STAR}</svg>`).join('');
const chips = (name, list, now, label) => `<div class="chips">${list.map(x => `<button class="chip" data-act="${name}" data-v="${x}" aria-pressed="${String(x) === String(now)}">${esc(label ? label(x) : W(x))}</button>`).join('')}</div>`;
const touchy = () => !input.pad && matchMedia('(pointer:coarse)').matches, howTo = () => input.pad ? ['howPad1', 'howPad2', 'howPad3', 'howPad4'] : touchy() ? ['howTouch1', 'howTouch2', 'howTouch3'] : ['howKeys1', 'howKeys2', 'howKeys3'];

// ---- settings reach every part of the game from here
export function apply() {
  const s = me.settings; game.settings = s; document.documentElement.dataset.colours = s.colours; document.documentElement.lang = s.language; setVolume({ on: 1, low_: .35, off: 0 }[s.sound]); setQuality(s.quality); $('#dot').hidden = s.dot !== 'on'; $('#lob').textContent = W('lobKey'); $('#touch').textContent = W('touchKey'); $('#look').textContent = W('lookKey'); $('#tape b').textContent = W('replay'); $('#tape span').textContent = W('skip'); $('#hint').innerHTML = `<i class="x"></i>${T('pick')}<i class="o"></i>${T('back')}`;
  const c = { normal: ['#d8ff3e', '#ff7a4d'], redgreen: ['#7fd6ff', '#ffb347'], blueyellow: ['#ff9fc4', '#6ff0c8'], contrast: ['#ffff00', '#ffffff'] }[s.colours]; marks.target.material.color.set(c[0]); marks.aim.material.color.set(c[1]); marks.aimDot.material.color.set(c[1]);
}
const AMB = { club: { hall: 1 }, sunset: { sea: 1 }, rooftop: { city: 1 }, arena: { crowd: 1, hall: .5 } };
async function venue(id) { if (venueName() !== id) await setVenue(id); ambience(AMB[id]); }

// ---- screens
let screen = 'home', stage = null; const show = (html, cls) => { menu.className = 'safe ' + (cls || 'full'); menu.innerHTML = html; menu.hidden = false; menu.scrollTop = 0; $('#hud').hidden = true; $('#ask').hidden = true; game.paused = true; if (document.pointerLockElement) document.exitPointerLock(); }, head = (t, to = 'home') => `<div class="head"><button class="back" data-go="${to}" aria-label="${T('back')}"></button><h2>${T(t)}</h2></div>`;
function endStage() { if (stage) { scene.remove(stage.g); stage = null; game.stage3d = null; } }
export function demo() { endStage(); if (game.kind !== 'demo') startMatch({ demo: true, level: 3, format: 'short' }); }
const pages = {
  home() {
    demo(); const [lv, left, need] = Profile.level(me.xp), tasks = Profile.daily(me.day);
    show(`<div class="home"><div><h1><span>Four Walls</span>Padel</h1><p>${T('tagline')}</p></div>
      <button class="go" data-go="play"><span><b>${T('play')}</b><small>${T('quickNote')}</small></span></button>
      <div class="two"><button class="tile hot" data-go="training">${T('training')}<small>${T('trainingNote')}</small></button><button class="tile" data-go="tournament">${T('tournament')}<small>${T('tournamentNote')}</small></button><button class="tile" data-go="racket">${T('racket')}</button><button class="tile" data-go="profile">${T('profile')}<small>${T('level')} ${lv}</small></button></div>
      <div class="tasks"><b>${T('today')}</b>${tasks.map(t => { const n = Math.min(t.goal, me.counts[t.count] || 0); return `<div class="task"><span>${T(t.id)}</span><span>${n}/${t.goal}</span><div class="bar"><i style="width:${n / t.goal * 100}%"></i></div></div>`; }).join('')}</div>
      <button class="tile" data-go="options" style="min-height:48px">${T('options')}</button></div>`, 'home_');
  },
  play() {
    demo(); show(`<div class="page">${head('play')}<div class="cols">
      <div class="field"><h3>${T('opponents')}</h3>${chips('level', [1, 2, 3, 4], setup.level, x => W('bot' + x))}</div><div class="field"><h3>${T('format')}</h3>${chips('format', ['tiebreak', 'short', 'set', 'fullSuper', 'full'], setup.format)}</div>
      <div class="field"><h3>${T('side')}</h3>${chips('seat', [1, 2], setup.seat, x => W(x === 1 ? 'left' : 'right'))}</div><div class="field"><h3>${T('venue')}</h3>${chips('venue', Venues.order, setup.venue)}</div>
      <div class="field"><h3>${T('deuce')}</h3>${chips('deuce', ['star', 'golden', 'advantage'], setup.deuce)}</div></div><button class="go" data-act="match" style="max-width:420px"><b>${T('start')}</b></button></div>`);
  },
  training() {
    demo(); const groups = ['glass', 'net', 'air', 'tactic', 'head'];
    show(`<div class="page">${head('training')}<div class="field"><h3>${T('session')}</h3><div class="chips"><button class="chip" aria-pressed="true" data-act="session" data-v="mine">${T('s_mine')}</button>${Drills.sessions.map(s => `<button class="chip" data-act="session" data-v="${s.id}">${T('s_' + s.id)}</button>`).join('')}</div><p style="margin:10px 0 0;max-width:42em;color:var(--soft)">${T('sessionNote')}</p></div>
      ${groups.map(g => `<div class="field"><h3>${T('g_' + g)}</h3><div class="drills">${Drills.list.filter(d => d.group === g).map(d => `<button class="drill" data-act="drill" data-v="${d.id}"><b>${T('d_' + d.id)}</b><span class="stars">${stars(me.stars[d.id] || 0)}${me.scores[d.id] ? `&nbsp;${me.scores[d.id]}` : ''}</span></button>`).join('')}</div></div>`).join('')}</div>`);
  },
  tournament() {
    demo(); show(`<div class="page">${head('tournament')}<p style="margin:0">${T('tournamentNote')}</p><div class="brk">${[1, 2, 3].map(r => `<div class="${r <= cup ? 'won' : r === cup + 1 ? 'on' : ''}"><b>${T('round' + r)}</b><span>${T('bot' + cupLevel(r))}</span></div>`).join('')}</div><div class="field"><h3>${T('side')}</h3>${chips('seat', [1, 2], setup.seat, x => W(x === 1 ? 'left' : 'right'))}</div><button class="go" data-act="cup" style="max-width:420px"><b>${T('round' + (cup + 1))}</b></button></div>`);
  },
  racket(tab = 'feel', part) {
    if (!stage) { stop(); stage = { g: new THREE.Group(), turn: 0 }; scene.add(stage.g); game.stage3d = dt => { stage.turn += dt * .7; const wide = innerWidth > 700; camera.fov = 40; camera.updateProjectionMatrix(); camera.position.set(0, 1.35, 3.2); camera.rotation.set(-.02, 0, 0); stage.g.position.set(wide ? -.3 * camera.aspect * .72 : 0, wide ? 1.36 : 1.58, 2.1); stage.g.rotation.set(0, Math.sin(stage.turn) * .9 + Math.PI, .2); stage.g.scale.setScalar(wide ? 1.15 : .72); }; }
    stage.g.clear(); stage.g.add(makeRacket(me.racket)); stage.tab = tab; const list = Racket.parts.filter(p => p.look === (tab === 'look')), s = Racket.stats(me.racket), [lv] = Profile.level(me.xp);
    const top = menu.scrollTop; show(`<div class="page">${head('racket')}<div class="shop"><div class="stage"></div><div style="display:grid;gap:18px;align-content:start"><div class="chips"><button class="chip" data-act="tab" data-v="feel" aria-pressed="${tab === 'feel'}">${T('feelTab')}</button><button class="chip" data-act="tab" data-v="look" aria-pressed="${tab === 'look'}">${T('lookTab')}</button></div>
      ${tab === 'feel' ? `<div style="display:grid;gap:7px">${['power', 'control', 'spin', 'sweet', 'speed'].map(k => `<div class="stat"><span>${T(k)}</span><div class="bar"><i style="width:${clamp(50 + s[k] * 6, 6, 100)}%"></i></div></div>`).join('')}<p style="margin:4px 0 0;color:var(--soft)">${T('racketNote')}</p></div>` : ''}
      ${list.map(p => `<div class="field"><h3>${T('p_' + p.id)}</h3><div class="chips">${p.options.map(o => { const lock = o.level > lv, c = Racket.colours[o.id]; return `<button class="chip" data-act="part" data-p="${p.id}" data-v="${o.id}" aria-pressed="${me.racket[p.id] === o.id}" ${lock ? 'disabled' : ''}>${c && p.look ? `<i style="background:rgb(${c.map(x => Math.round(x * 255))})"></i>` : ''}${esc(on(o.id))}${lock ? ` · ${T('unlockAt')} ${o.level}` : ''}</button>`; }).join('')}</div></div>`).join('')}</div></div></div>`, 'shopping'); if (part) menu.scrollTop = top;
  },
  profile() {
    demo(); const [lv, left, need] = Profile.level(me.xp), days = Object.keys(me.weekDays).filter(k => me.weekDays[k]).length;
    show(`<div class="page">${head('profile')}<div class="row"><h3 style="font-size:32px">${T('level')} ${lv}</h3><span>${left}/${need}</span><div class="bar"><i style="width:${left / need * 100}%"></i></div></div>
      <div class="facts">${[['matches', me.matches], ['wins', me.wins], ['winners', me.winners], ['errors', me.errors], ['glassShots', me.glass], ['longest', me.longest], ['fastest', me.fastest ? me.fastest + ' km/h' : '0']].map(([k, n]) => `<div><b>${n}</b><span>${T(k)}</span></div>`).join('')}</div>
      <div class="cols"><div class="field"><h3>${T('skills')}</h3><div style="display:grid;gap:10px">${Drills.skills.map(k => `<div class="row"><span>${T('k_' + k)}</span><span>${me.skills[k] ?? T('notYet')}</span><div class="bar"><i style="width:${me.skills[k] || 0}%"></i></div></div>`).join('')}</div></div>
      <div class="field"><h3>${T('week')}</h3><div class="row"><span>${T('weekNote')}</span><span>${Math.min(2, days)}/2</span><div class="bar"><i style="width:${Math.min(1, days / 2) * 100}%"></i></div></div><h3 style="margin-top:22px">${T('badges')}</h3><div class="chips">${Profile.badges.map(b => `<span class="chip" style="${me.badges[b] ? 'background:var(--lime);color:var(--ink)' : 'opacity:.55'}">${T('b_' + b)}</span>`).join('')}</div></div></div></div>`);
  },
  options(to = 'home') {
    if (to === 'home') demo(); const label = (s, o) => s.id === 'fov' ? o + '°' : s.id === 'language' ? Words.names[o] : W(o);
    show(`<div class="page">${head('options', to)}<div class="opts">${Profile.settings.map(s => `<label for="o-${s.id}">${T('o_' + s.id)}<select id="o-${s.id}" data-set="${s.id}">${[...s.options].sort((a, b) => s.id === 'fov' ? a - b : 0).map(o => `<option value="${o}" ${me.settings[s.id] === o ? 'selected' : ''}>${esc(label(s, o))}</option>`).join('')}</select></label>`).join('')}</div><div class="field"><h3>${T('howRing')}</h3><p style="margin:0;line-height:1.7">${howTo().map(T).join('<br>')}</p></div></div>`); screen = to === 'home' ? 'options' : 'pauseOptions';
  },
};
export function go(name, ...a) { screen = name; if (name !== 'racket') endStage(); pages[name](...a); if (name !== 'racket' && !touchy()) menu.querySelector('.go,.back')?.focus?.({ preventScroll: true }); HOT?.snapshot?.(() => ({ screen: ['play', 'training', 'tournament', 'racket', 'profile', 'options'].includes(screen) ? screen : 'home' })); }

// ---- playing
let last = null, queue = null; const kit = () => ({ racket: me.racket, assisted: me.settings.mode === 'assisted', hand: me.settings.hand === 'leftHand' ? -1 : 1 });
function enter() { endStage(); menu.hidden = true; $('#hud').hidden = false; $('#ask').hidden = true; $('#keys').hidden = !touchy(); game.paused = false; $('#say').classList.remove('on'); $('#cue').classList.remove('on'); }
const cupLevel = r => Math.min(4, r + Math.min(1, me.cups)), CUPV = ['club', 'rooftop', 'arena'];
async function match(o) { last = { kind: 'match', o }; fade(true); await venue(o.venue); startMatch({ ...o, mate: Math.min(4, o.level + (o.level < 3 ? 1 : 0)), ...kit() }); enter(); $('#drill').hidden = true; $('#score').hidden = false; board(); fade(false); if (!me.seen.how) { me.seen.how = true; save(); intro(['howRing'], ''); } }
async function drill(id) {
  last = { kind: 'drill', id }; fade(true); await venue(setup.venue); startDrill(id, kit()); enter(); $('#score').hidden = true; $('#drill').hidden = false; pips = []; drillBar(); fade(false); intro(['h_' + id], 'd_' + id);
}
function intro(keys, title) { // a card before the first ball: what to do and how
  const how = howTo(), first = !me.seen[input.pad ? 'pad' : 'keys'] || !title, ask = game.coach?.drill.kind === 'decide'; me.seen[input.pad ? 'pad' : 'keys'] = true; save();
  show(`<div class="card">${title ? `<h2>${T(title)}</h2>` : `<h2>${T('play')}</h2>`}${keys.map(k => `<p>${T(k)}</p>`).join('')}${first && !ask ? `<p style="color:var(--soft)">${how.map(T).join('<br>')}</p>` : ''}<div class="btns"><button class="btn main" data-act="resume">${T('start')}</button></div></div>`, 'dim'); menu.querySelector('.main').focus({ preventScroll: true });
}
function fade(x) { $('#fade').style.opacity = x ? 1 : 0; }
export function pause() { if (game.kind === 'demo' || game.kind === 'none' || !menu.hidden) { if (screen === 'pause') resume(); return; } screen = 'pause'; show(`<div class="card"><h2>${T('menu')}</h2><div class="btns" style="flex-direction:column"><button class="btn main" data-act="resume">${T('resume')}</button><button class="btn" data-act="pauseOptions">${T('options')}</button><button class="btn" data-act="leave">${T('leave')}</button></div></div>`, 'dim'); }
function resume() { menu.hidden = true; $('#hud').hidden = false; $('#keys').hidden = !touchy(); game.paused = false; screen = 'court'; game.settings = me.settings; if (game.coach?.state === 'ask') askCard(); }

menu.addEventListener('change', e => { const k = e.target.dataset.set; if (!k) return; me.settings[k] = e.target.value; apply(); save(); if (game.me) { game.me.hand = kit().hand; game.me.assisted = kit().assisted; } if (k === 'language') pages.options(screen === 'pauseOptions' ? 'pause' : 'home'); });
addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; wake(); if (b.closest('#menu,#ask')) sound('tap', .5); if (b.id === 'pause') return pause();
  if (b.dataset.go === 'pause') { menu.hidden = true; return pause(); } if (b.dataset.go) return go(b.dataset.go); const v = b.dataset.v, a = b.dataset.act; if (!a) return;
  if (['level', 'format', 'seat', 'venue', 'deuce'].includes(a)) { setup[a] = isNaN(v) ? v : +v; save(); for (const c of b.parentNode.children) c.setAttribute('aria-pressed', c === b); if (a === 'venue') venue(v); }
  else if (a === 'match') match({ ...setup }); else if (a === 'cup') match({ level: cupLevel(cup + 1), format: 'tiebreak', deuce: 'star', seat: setup.seat, venue: CUPV[cup], cup: true });
  else if (a === 'drill') { queue = null; drill(v); } else if (a === 'session') { queue = { list: v === 'mine' ? Profile.plan(me) : [...Drills.sessions.find(s => s.id === v).list], at: 0, got: 0 }; drill(queue.list[0]); }
  else if (a === 'next') { queue.at++; if (queue.at < queue.list.length) drill(queue.list[queue.at]); else sessionDone(); } else if (a === 'again') last.kind === 'match' ? match(last.o) : drill(last.id);
  else if (a === 'resume') resume(); else if (a === 'pauseOptions') pages.options('pause'); else if (a === 'leave') { const to = game.kind === 'drill' ? 'training' : 'home'; queue = null; stop(); go(to); } else if (a === 'home') { stop(); go(queue || last?.kind === 'drill' ? 'training' : last?.o.cup ? 'tournament' : 'home'); queue = null; }
  else if (a === 'tab') pages.racket(v); else if (a === 'part') { me.racket[b.dataset.p] = v; save(); pages.racket(stage.tab, true); } else if (a === 'answer') answer(+v); else if (a === 'choose') { $('#ask').hidden = true; Match.choose(game.m, game.me.id, v === 'right'); }
});

// ---- scoreboard and words over the court
let sayFor = 0, cueFor = 0, pips = [];
const say = (a, b = '', t = 1.5) => { $('#say b').textContent = a; $('#say span').textContent = b; $('#say').classList.add('on'); sayFor = t; };
const cue = (a, b, c, t = 1.1) => { const q = $('#cue'); q.firstElementChild.textContent = a; q.lastElementChild.textContent = b; q.className = 'on ' + c; cueFor = t; };
function board() { cubeScore();
  const m = game.m, s = m.score, mine = game.me.pair, [a, b] = Score.call(s), pts = [a, b], sv = Score.server(s) <= 2 ? 1 : 2, sets = s.history || [];
  $('#score').innerHTML = [mine, 3 - mine].map((p, i) => `<div class="n"><i class="${sv === p ? 'on' : ''}"></i>${T(i ? 'them' : 'us')}</div><div class="g">${sets.map(h => `<span>${h[p - 1]}</span>`).join('')}<span>${s.format === 'tiebreak' || (s.tie && !s.games[0] && !s.games[1]) ? '' : s.games[p - 1]}</span></div><div class="p">${pts[p - 1]}</div>`).join('');
}
function cubeScore() { const m = game.m; if (!m || game.kind !== 'match') return; const [a, b] = Score.call(m.score), mine = game.me.pair, p = [a, b]; scoreCube([[W('us'), String(p[mine - 1])], [W('them'), String(p[2 - mine])]]); }
function drillBar() { const c = game.coach, d = c.drill, n = d.balls; $('#drill').innerHTML = `<span>${T('d_' + d.id)}</span>${n ? `<span class="pips">${Array.from({ length: n }, (_, i) => `<i data-p="${pips[i] ?? ''}"></i>`).join('')}</span>` : `<span>${d.kind === 'rally' ? c.count || 0 : c.good} &nbsp;${T('best')} ${Math.max(me.scores[d.id] || 0, d.kind === 'rally' ? c.best : c.good)}</span>`}${c.streak > 2 ? `<span style="color:var(--lime)">${c.streak} ${T('streak')}</span>` : ''}`; }
const O = game.on, reason = k => W(k === 'out' ? 'out' : k);
O.menu = () => { if (screen === 'pause' || screen === 'pauseOptions') { screen = 'pause'; resume(); } else pause(); };
O.demo = () => { stop(); demo(); };
O.frame = dt => { if (sayFor > 0 && (sayFor -= dt) <= 0) $('#say').classList.remove('on'); if (cueFor > 0 && (cueFor -= dt) <= 0) $('#cue').classList.remove('on'); const c = game.coach; if (c?.drill.kind === 'place' && c.state === 'walk') { $('#cue').className = 'on'; $('#cue b').textContent = Math.max(0, 4 - c.clock).toFixed(1); $('#cue span').textContent = ''; cueFor = .2; } };
O.place = e => { board(); $('#ask').hidden = true; const m = game.m, mine = game.me.id; if (Score.matchPoint(m.score)) say(W('matchPoint'), '', 1.4); else if (Score.deciding(m.score)) say(W('deciding'), '', 1.4); if (e.server === mine) say(W('yourServe'), me.matches < 3 ? W('serveHow') : W(e.attempt === 2 ? 'second' : 'first'), 3); else if (e.receiver === mine && me.matches < 3) say(W('youReceive'), '', 1.8); };
O.again = e => say(W('yourServe'), reason(e.reason), 2.2);
O.serve = () => { drillBar(); say(W('yourServe'), W('serveHow'), 2); };
O.hit = e => { const t = e.timing, w = Math.abs(t) < .3 ? 'perfect' : t < 0 ? 'late' : 'early'; if (me.settings.cue !== 'off') cue(W(e.name), `${W(w)} · ${Math.round(e.speed * 3.6)} km/h`, w === 'perfect' ? 'perfect' : Math.abs(t) > .7 ? 'off' : ''); };
O.whiff = () => cue(W('missed'), '', 'off', 1.4);
O.fault = e => say(W('fault'), reason(e.reason), 1.2); O.let = () => say(W('let'), '', 1.2);
O.point = e => { const us = e.pair === game.me.pair; game.log.won = game.log.won || [0, 0]; game.log.won[us ? 0 : 1]++; board(); say(W(us ? 'pointUs' : 'pointThem'), reason(e.reason) + (e.shots > 5 ? ` · ${e.shots} ${W('shots').toLowerCase()}` : ''), 1.8); sound(us ? 'good' : 'wrong', .4); };
O.game = e => { board(); say(W('game'), W(e.pair === game.me.pair ? 'us' : 'them'), 2); sound('game', .5); }; O.set = e => { board(); say(W('setWon'), W(e.pair === game.me.pair ? 'us' : 'them'), 2.2); cheer(1); }; O.ends = () => { setTimeout(() => { if (game.kind === 'match') { fade(true); setTimeout(() => fade(false), 700); } }, 2350); };
O.choose = e => { if (e.pair !== game.me.pair) return; const a = $('#ask'); a.hidden = false; a.innerHTML = `<p class="why">${T('chooseSide')}</p><div class="opt"><button data-act="choose" data-v="left">${T('toLeft')}</button><button data-act="choose" data-v="right">${T('toRight')}</button></div>`; if (document.pointerLockElement) document.exitPointerLock(); };
O.digit = n => { const b = $('#ask').hidden ? null : $('#ask .opt').children[n - 1]; b?.click(); };
O.match = e => {
  const won = e.pair === game.me.pair, o = last.o, final = o.cup && won && cup === 2, m = game.m; board(); Profile.today(me, day());
  const news = Profile.match(me, game.me.stats, { won, points: m.points, longest: m.longest, perfect: game.log.perfect, level: o.level, wonWith: game.log.wonWith, cup: final }); if (o.cup) cup = won ? (cup + 1) % 3 : 0; save();
  const s = game.me.stats, h = m.score.format === 'tiebreak' ? (game.log.won || []).join(' - ') : m.score.history.length ? m.score.history.map(x => game.me.pair === 1 ? `${x[0]}-${x[1]}` : `${x[1]}-${x[0]}`).join('  ') : ''; const title = final ? 'cupWon' : won ? 'win' : 'lose';
  sound(won ? 'win' : 'game', .6); if (won || venueName() === 'arena') { sound('cheer', .5); cheer(1); } const w = m.seats.filter(q => q.pair === e.pair), side = Match.sideOf(m, e.pair), mid = { x: clamp((w[0].pos.x + w[1].pos.x) / 2, -2.4, 2.4), z: side * clamp((Math.abs(w[0].pos.z) + Math.abs(w[1].pos.z)) / 2, 3.2, 6) }, kind = game.m;
  let shown = false; const end = () => { if (shown || game.m !== kind) return; shown = true; show(`<div class="card"><h2>${T(title)}</h2>${h ? `<p class="num" style="font-size:34px">${h}</p>` : ''}${o.cup && !won ? `<p>${T('cupLost')}</p>` : ''}<div class="facts">${[['winners', s.winners], ['errors', s.errors], ['glassShots', s.glass], ['longest', m.longest], ['fastest', Math.round(s.best * 3.6)]].map(([k, n]) => `<div><b>${n}</b><span>${T(k)}</span></div>`).join('')}</div>${newsHtml(news)}<div class="btns">${o.cup ? `<button class="btn main" data-act="home">${T('next')}</button>` : `<button class="btn main" data-act="again">${T('again_')}</button><button class="btn" data-act="home">${T('menu')}</button>`}</div></div>`, 'dim'); screen = 'end'; };
  if (me.settings.replays === 'off') setTimeout(end, 1900); else setTimeout(() => { if (game.m !== kind) return; begin('win', { pair: e.pair, mid }); O.scene = k => { if (k === 'win') end(); }; setTimeout(() => { if (!shown && game.m === kind) { end(); } }, Cinema.WIN * 1000); }, 900);
};
const newsHtml = news => `<div class="news">${news.map(n => n.kind === 'xp' ? '' : n.kind === 'level' ? `<div><b>${T('level')} ${n.level}</b><span>${n.opened.length ? T('unlocked') + ': ' + n.opened.map(x => esc(on(x))).join(', ') : ''}</span></div>` : n.kind === 'badge' ? `<div><b>${T('badges')}</b><span>${T('b_' + n.id)}</span></div>` : n.kind === 'task' ? `<div><b>${T('today')}</b><span>${T(n.id)}</span></div>` : n.kind === 'record' ? `<div><b>${T('best')}</b><span>${n.score}</span></div>` : n.kind === 'week' ? `<div><b>${T('week')}</b><span>2/2</span></div>` : '').join('')}<div><b>+${news.filter(n => n.kind === 'xp').reduce((a, n) => a + n.amount, 0)}</b><span>${T('xp')}</span></div></div>`;

// ---- drills
O.drill = () => drillBar(); O.feed = () => { drillBar(); $('#ask').hidden = true; }; O.count = drillBar;
const map = (list, ball) => `<svg viewBox="-5.6 -10.6 11.2 21.2" aria-hidden="true"><rect x="-5" y="-10" width="10" height="20" fill="#1c6fb2" stroke="#fff" stroke-width=".16"/><path d="M-5 -6.95H5M-5 6.95H5M0 -6.95V6.95" stroke="#fff9" stroke-width=".1"/><path d="M-5 0H5" stroke="#fff" stroke-width=".28"/>${list.map(([x, z, c]) => `<circle cx="${x}" cy="${z}" r=".62" fill="${c}"/>`).join('')}<circle cx="${ball[0]}" cy="${ball[1]}" r=".36" fill="#d8ff3e" stroke="#0b1e33" stroke-width=".1"/></svg>`;
const plan = () => { const s = game.m.seats, b = game.m.ball.pos; return map(s.map(x => [x.pos.x, x.pos.z, x === game.me ? '#fff' : x.pair === 1 ? '#8fdcff' : '#ff8a66']), [b.x, b.z]); };
function askCard() { const q = game.coach.question; if (!q) return; const a = $('#ask'); a.hidden = false; a.innerHTML = plan() + `<div class="opt">${q.options.map((o, i) => `<button data-act="answer" data-v="${i + 1}">${T(o)}</button>`).join('')}</div>`; if (document.pointerLockElement) document.exitPointerLock(); }
O.ask = askCard; O.place_ = null;
const matchPlace = O.place; O.place = e => { if (game.kind === 'match') return matchPlace(e); say(W('d_place'), '', 1); const a = $('#ask'); a.hidden = false; a.innerHTML = plan(); };
function answer(i) { const q = game.coach.question; if (!q) return; const best = q.options.indexOf(q.scene.best); [...$('#ask .opt').children].forEach((b, n) => { if (n === best) b.className = 'yes'; else if (n === i - 1) b.className = 'no'; b.disabled = true; }); Coach.answer(game.coach, i); }
O.judge = e => {
  pips[e.ball - 1] = e.points; drillBar(); const good = e.points >= 2; cue(W(e.word), e.off !== undefined ? `${e.off.toFixed(1)} m` : e.name ? W(e.name) : '', good ? 'perfect' : e.points ? '' : 'off', 1.3); sound(e.points === 3 ? 'perfect' : good ? 'good' : e.points ? 'tap' : 'wrong', .5);
  if (e.why) { const a = $('#ask'); a.hidden = false; if (!a.querySelector('.opt')) a.innerHTML = plan() + '<div class="opt"></div>'; a.insertAdjacentHTML('afterbegin', `<p class="why">${T(e.why)}</p>`); }
};
O.done = d => {
  $('#ask').hidden = true; Profile.today(me, day()); const news = Profile.drill(me, d); save(); if (queue) queue.got += d.stars;
  sound(d.stars ? 'star' : 'game', .6); show(`<div class="card"><h2>${T('d_' + d.id)}</h2><div class="big">${stars(d.stars)}</div><p class="num" style="font-size:38px">${d.max ? `${d.score}/${d.max}` : d.score}</p>${d.stars < 3 ? `<p>${T('h_' + d.id)}</p>` : ''}${newsHtml(news)}<div class="btns">${queue ? `<button class="btn main" data-act="next">${T('next')}</button>` : `<button class="btn main" data-act="again">${T('again_')}</button>`}<button class="btn" data-act="${queue ? 'again' : 'home'}">${T(queue ? 'again_' : 'menu')}</button></div></div>`, 'dim'); screen = 'end';
};
function sessionDone() { stop(); demo(); const weak = queue.list.map(id => Drills.find(id)).sort((a, b) => (me.stars[a.id] || 0) - (me.stars[b.id] || 0))[0]; sound('win', .6); show(`<div class="card"><h2>${T('sessionDone')}</h2><p class="num" style="font-size:38px">${queue.got}/${queue.list.length * 3}</p><p><b>${T('takeToCourt')}</b><br>${T('h_' + weak.id)}</p><div class="btns"><button class="btn main" data-act="home">${T('done')}</button></div></div>`, 'dim'); screen = 'end'; }
export { venue, setup };
