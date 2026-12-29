// Pictures of play in each venue, at moments that matter. VENUES=club,arena
export default async ({ p, shot }) => {
  for (const v of (process.env.VENUES || 'club,sunset,rooftop,arena').split(',')) {
    await p.evaluate(async v => { const { go, renderer, game } = padel; renderer.setAnimationLoop(null); game.blind = true; go('play'); document.querySelector(`[data-act=venue][data-v=${v}]`).click(); document.querySelector('[data-act=match]').click(); for (let i = 0; i < 80 && (game.kind !== 'match' || !document.querySelector('.card')) ; i++) await new Promise(r => setTimeout(r, 100)); document.querySelector('[data-act=resume]')?.click(); window.steps = 0; }, v);
    for (const want of ['approach', 'glass', 'strike', 'serve']) {
      const ok = await p.evaluate(async want => { const { game, input, press, release, frame, Match } = padel; let after = 0;
        for (let t = 0; t < 60 * 90; t++) { if (!document.querySelector('#menu').hidden) { document.querySelector('[data-act=again]')?.click(); await new Promise(r => setTimeout(r, 900)); } const m = game.m, u = game.me, pl = game.plan; frame(1 / 60); input.x = input.z = 0; const sd = Match.sideOf(m, u.pair);
          if (pl.spot) { const dx = pl.spot.x - u.pos.x, dz = pl.spot.z - u.pos.z, d = Math.hypot(dx, dz); if (d > .1) { input.x = dx / d * sd; input.z = dz / d * sd; } }
          if (m.stage === 'choose') document.querySelector('#ask [data-act=choose]')?.click();
          if (m.stage === 'ready') { if (!input.holding) press('hit'); } else if (m.stage === 'drop') { if (want === 'serve' && input.holding && m.flight.bounces >= 1) after = 1; if (input.holding && m.flight.bounces >= 1 && m.ball.vel.y < 1.1 && want !== 'serve') release(); }
          else if (m.stage === 'live' && pl.spot) { const left = (pl.tick - m.tick) / 240; if (!input.holding && left < .55) press('hit'); if (want === 'approach' && left < .5) after = 1; if (want === 'glass' && m.flight.back && left < .5) after = 1; if (input.holding && left <= .17) { release(); if (want === 'strike') after = 9; } }
          if (after && --after === 0) return true; if (t % 300 === 0) await new Promise(r => setTimeout(r)); } return false; }, want);
      await p.evaluate(() => { padel.game.blind = false; padel.frame(.001); }); await shot(`${v}-${want}`); await p.evaluate(() => { padel.game.blind = true; }); if (!ok) console.log(v, want, 'not reached');
    }
  }
};
