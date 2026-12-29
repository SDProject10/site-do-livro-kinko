// A robot with your controls: walks to the ring, holds, aims and lets go at the ideal moment. MORE=./web_more.mjs, GAMES="match" or drill ids
export default async ({ p, shot, kind, bad }) => {
  const what = (process.env.GAMES || 'match').split(',');
  await p.evaluate(() => { document.querySelector('#menu').hidden; window.robot = setInterval(() => { const { game, input, press, release } = padel, m = game.m, me = game.me; if (!m || game.paused || game.kind === 'demo') return; const now = performance.now();
    if (game.coach?.state === 'ask') { const b = document.querySelectorAll('#ask .opt button'); if (b.length && !b[0].disabled && !window.waitAsk) { window.waitAsk = setTimeout(() => { b[Math.random() * b.length | 0].click(); window.waitAsk = 0; }, 400); } }
    const g = game.coach?.ghost, side = 1; if (m.stage === 'choose') document.querySelector('#ask button')?.click();
    if (m.stage === 'ready' && game.coach?.state !== 'ask') { if (!input.holding) { press('hit'); } }
    else if (m.stage === 'drop' && m.flight?.bounces >= 1 && m.ball.vel.y < 1.2 && input.holding) { release(); }
    else if (game.plan.spot && !input.holding && m.stage === 'live') press('hit');
    if (m.stage === 'live' && input.holding && game.plan.spot && (game.plan.tick - m.tick) / 240 < .16) { game.order.aimX = Math.random() - .5; release(); } }, 8); });
  for (const w of what) {
    if (w.startsWith('match')) { await p.evaluate(() => { padel.go('play'); document.querySelector('[data-act=match]').click(); }); } else await p.evaluate(id => { padel.go('training'); document.querySelector(`[data-act=drill][data-v=${id}]`).click(); }, w);
    await p.waitForTimeout(1500); await shot(w + '-intro'); await p.evaluate(() => document.querySelector('[data-act=resume]')?.click());
    const secs = +(process.env.SECS || 30), pics = +(process.env.PICS || 4), mid = process.env.AT; for (let i = 0; i < pics; i++) { await p.waitForTimeout(secs * 1000 / pics); await shot(w + '-' + i); }
    console.log(w, await p.evaluate(() => { const g = padel.game, m = g.m; return JSON.stringify({ kind: g.kind, stage: m?.stage, score: m?.score && [m.score.points, m.score.games], stats: g.me?.stats && { ...g.me.stats, kinds: undefined }, points: m?.points, longest: m?.longest, coach: g.coach && { state: g.coach.state, ball: g.coach.ball }, paused: g.paused, card: document.querySelector('.card')?.innerText.slice(0, 120) }); }));
  }
};
