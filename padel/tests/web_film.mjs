// The film scenes in one arena: walk-in, a replay, the winners, the menu. VENUES=arena
export default async ({ p, shot, bad }) => {
  const v = (process.env.VENUES || 'arena').split(',')[0], run = (n, stop) => p.evaluate(async ([n, stop]) => { const { game, frame } = padel; for (let i = 0; i < n; i++) { frame(1 / 60); if (stop && game.scene?.kind === stop) return true; if (i % 200 === 0) await new Promise(r => setTimeout(r)); } return false; }, [n, stop]), snap = async n => { await p.evaluate(() => { padel.game.blind = false; padel.frame(.001); }); await shot(`film-${v}-${n}`); await p.evaluate(() => { padel.game.blind = true; }); };
  await p.evaluate(async v => { const { go, renderer, game } = padel; renderer.setAnimationLoop(null); game.blind = true; await padel.world.setVenue(v); }, v);
  for (const i of [1, 2, 3]) { await p.evaluate(i => { padel.game.orbit = 13 * i + 5; }, i); await run(30); await snap('menu' + i); }
  await p.evaluate(async v => { const { go, game } = padel; go('play'); document.querySelector(`[data-act=venue][data-v=${v}]`).click(); document.querySelector('[data-act=match]').click(); for (let i = 0; i < 80 && game.kind !== 'match'; i++) await new Promise(r => setTimeout(r, 100)); document.querySelector('[data-act=resume]')?.click(); }, v);
  await run(75); await snap('intro1'); await run(125); await snap('intro2'); await run(140); await snap('intro3'); await run(160); await snap('start');
  // everybody a bot now, so that points are played without a tester
  await p.evaluate(() => { const { game } = padel; game.m.seats.forEach(s => { s.human = false; s.level = 4; }); });
  const got = await run(60 * 200, 'replay'); if (!got) bad.push('no replay came'); else { await run(50); await snap('replay1'); await run(34); await snap('replay2'); await run(60); await snap('replay3'); }
  await p.evaluate(() => { const { game } = padel, s = game.m.score; padel.skip?.(); game.scene && 0; s.points = [6, 0]; s.games && 0; });
  await run(400); const won = await p.evaluate(async () => { const { game, frame } = padel; for (let i = 0; i < 60 * 150 && game.m && game.m.stage !== 'over'; i++) { frame(1 / 60); if (i % 200 === 0) await new Promise(r => setTimeout(r)); } await new Promise(r => setTimeout(r, 1100)); return game.scene?.kind; });
  if (won !== 'win') bad.push('no winner scene: ' + won); await run(110); await snap('win1'); await run(80); await snap('win2');
};
