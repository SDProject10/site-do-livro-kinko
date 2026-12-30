// Starts everything: loads the models, then shows the menu over a match played by bots.
import { renderer, buildCourt, buildBall, resize, ease } from './world.js';
import { loadPeople } from './people.js';
import { game, input, frame, view, press, release, people } from './play.js';
import { apply, go, venue, setup, me, pause } from './ui.js';
import './pad.js';
import * as shared from './shared.js';
import * as world from './world.js';
const bar = document.querySelector('#load i'); let n = 0; const step = p => p.then(x => { bar.style.width = `${Math.min(100, ++n * 25)}%`; return x; });
let t0 = performance.now(), slow = 0;
function loop(t) {
  const raw = (t - t0) / 1000; t0 = t; const dt = Math.min(raw, .05); frame(dt);
  if (raw < .2 && !document.hidden) { slow = Math.max(0, slow + (raw > .024 ? 1 : -.6)); if (slow > 75 && ease()) slow = -60; } // too slow for this device: a lighter film
}
async function boot(data) {
  apply(); resize(); addEventListener('resize', resize);
  await Promise.all([step(buildCourt()), step(buildBall()), step(loadPeople()), step(venue(setup.venue))]);
  document.fonts?.load?.('800 20px "Barlow Condensed"').catch(() => {}); go(data?.screen || 'home'); document.querySelector('#load').remove(); renderer.setAnimationLoop(loop);
  document.addEventListener('visibilitychange', () => { if (document.hidden && !game.paused) pause(); });
}
const start = d => boot(d).catch(e => { console.error(e); document.querySelector('#wait').textContent = 'The game could not load. Reload the page to try again.'; });
window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
window.padel = { frame, Match: shared.Match, game, input, view, press, release, shared, renderer, me, go, world, people }; // for the automatic play test
