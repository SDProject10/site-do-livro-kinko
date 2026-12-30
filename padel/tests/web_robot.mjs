// The same robot, but without drawing: thousands of frames in seconds. Plays whole matches and every drill through the real page.
export default async ({ p, bad, kind, shot }) => {
  const what = (process.env.GAMES || 'match').split(','), secs = +(process.env.SECS || 240);
  for (const w of what) {
    const r = await p.evaluate(async ({ w, secs }) => {
      const { game, input, press, release, renderer, frame, go, me } = padel; renderer.setAnimationLoop(null); game.blind = true; const words = {}, shots = {}, why = {}; let hits = 0, whiffs = 0;
      const [name, level, seat] = w.split(':'); if (name === 'match') { go('play'); if (level) document.querySelector(`[data-act=level][data-v="${level}"]`).click(); if (seat) document.querySelector(`[data-act=seat][data-v="${seat}"]`).click(); document.querySelector('[data-act=match]').click(); } else { go('training'); document.querySelector(`[data-act=drill][data-v=${name}]`).click(); }
      await new Promise(r => setTimeout(r, 900)); document.querySelector('[data-act=resume]')?.click();
      const O = game.on, wrap = (k, f) => { const o = O[k]; if (o.mine) { o.mine = f; return; } const n = e => { n.mine(e); return o(e); }; n.mine = f; O[k] = n; }; wrap('hit', e => { hits++; shots[e.name] = (shots[e.name] || 0) + 1; }); wrap('whiff', () => { whiffs++; }); wrap('point', e => { const k = (e.pair === game.me.pair ? '+' : '-') + e.reason; why[k] = (why[k] || 0) + 1; }); wrap('judge', e => { words[e.word] = (words[e.word] || 0) + 1; });
      let far = 0, asked = 0, t = 0, over = false; for (; t < secs * 60; t++) {
        if (document.querySelector('.card') && game.paused && !document.querySelector('#menu').hidden) { over = true; break; }
        const m = game.m, u = game.me, c = game.coach; frame(1 / 60); if (!game.m || game.m.stage === 'over') break;
        const pl = game.plan; input.x = input.z = 0; if (pl.spot) { const dx = (pl.spot.x - u.pos.x), dz = pl.spot.z - u.pos.z, d = Math.hypot(dx, dz), sd = padel.Match.sideOf(m, u.pair); if (d > .1) { input.x = dx / d * sd * Math.min(1, d * 4); input.z = dz / d * sd * Math.min(1, d * 4); } }
        if (c && c.drill.kind === 'place' && c.state === 'walk') { const g = c.scene?.stand || c.ghost?.spot; }
        if (c?.state === 'ask' && !asked) { asked = 40; } if (asked && --asked === 1) { const b = [...document.querySelectorAll('#ask .opt button')]; b[Math.random() * b.length | 0]?.click(); asked = 0; }
        if (m.stage === 'choose') document.querySelector('#ask [data-act=choose]')?.click();
        if (m.stage === 'ready') { if (!input.holding) press('hit'); } else if (m.stage === 'drop') { if (input.holding && m.flight.bounces >= 1 && m.ball.vel.y < 1.1) { game.order.aimX = .2; release(); } }
        else if (m.stage === 'live' && pl.spot) { const left = (pl.tick - m.tick) / 240; if (!input.holding && left < .6) { game.order.aimX = Math.random() * 1.6 - .8; press(Math.random() < .2 ? 'lob' : 'hit'); } if (input.holding && left <= .17) release(); } else if (input.holding && m.stage !== 'live') input.holding = null;
        far = Math.max(far, Math.abs(u.pos.x), Math.abs(u.pos.z) - 5); if (t % 600 === 0) await new Promise(r => setTimeout(r));
      }
      if (!over) await new Promise(r => setTimeout(r, 7600)); game.blind = false; const m = game.m; return { w, sec: Math.round(t / 60), over: over || !document.querySelector('#menu').hidden, hits, whiffs, points: m?.points, score: m?.score && [m.score.points, m.score.games, m.score.history], why, words, shots, card: document.querySelector('.card')?.innerText.replace(/\n+/g, ' | ').slice(0, 170), far: +far.toFixed(1) };
    }, { w, secs }); console.log(JSON.stringify(r)); if (!r.over) bad.push(w + ' did not finish');
    if (process.env.PIC) { await p.evaluate(() => padel.frame(.016)); await shot('end-' + w.replaceAll(':', '')); }
  }
};
