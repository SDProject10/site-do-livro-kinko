// Browser copy against the real Luau numbers, then a robot plays every practice. Run: lune run tests/web_dump > /tmp/ref.json; node tests/web_check.mjs /tmp/ref.json
import fs from 'fs';
import { BallSim, Shots, Drills, Swing, Practice, V, Config } from '../web/sim.js';
let bad = 0; const ok = (n, c, d = '') => { if (!c) bad++; console.log(c ? '  ok   ' : '  FAIL ', n, d); };
let far = 0, order = 0, spot = 0;
for (const r of JSON.parse(fs.readFileSync(process.argv[2]))) {
  const d = Drills[r.drill - 1], from = V(...d.from), s = Shots.solve(from, V(d.target[0] + r.n * d.jitter[0], 0, d.target[1] + r.n * d.jitter[1]), d.speed, d.top, 0, d.clear), b = BallSim.new(from, s.vel, s.spin), t = []; let j = 0;
  const m = Swing.meet(b, V(0, 0, 7), 1, 0, 1); if (r.spot) spot = Math.max(spot, Math.hypot(m.x - r.spot[0], m.z - r.spot[2]));
  for (let k = 1; k <= 480; k++) { const h = []; BallSim.step(b, BallSim.STEP, h); t.push(...h.map(x => x.name)); if (k % 40 === 0) { const p = r.path[j++]; far = Math.max(far, Math.hypot(b.pos.x - p[0], b.pos.y - p[1], b.pos.z - p[2])); } }
  if (t.join() !== [].concat(r.touches.length ? r.touches : []).join()) order++;
}
ok('21 flights match the Roblox physics', far < .02, `largest gap ${(far * 1000).toFixed(2)} mm`); ok('same walls, same order', order === 0); ok('same standing ring', spot < .05, `${(spot * 1000).toFixed(1)} mm`);
let seed = 7; const rnd = () => (seed = seed * 48271 % 2147483647) / 2147483647;
for (const d of Drills) {
  let hits = 0, over = 0; const p = new Practice(e => { if (e.kind === 'hit' && e.mine) hits++; if (e.kind === 'over') over++; }, rnd); p.drill = d; p.newBall(); let me = V(0, 0, 7);
  for (let i = 0; i < 40 * 60; i++) {
    p.update(1 / 60);
    if (!p.ball || p.rally.over || p.rally.hitter !== -1) continue;
    const s = Swing.meet(p.ball, me, 1, p.bounces, 1); if (s) { const x = s.x - me.x, z = s.z - me.z, l = Math.hypot(x, z), k = Math.min(1, Config.Player.speed / 60 / (l || 1)); me = V(me.x + x * k, 0, me.z + z * k); }
    const plan = Swing.plan(p.ball, me, 1, p.bounces, p.since, d.id === "return"); if (plan && Math.abs(plan.timing) < .15) p.release({ player: me, charge: .3, aimX: 0, aimZ: .5 });
  }
  ok(d.label, hits > 3, `${hits} hits, ${over} balls ended, best ${p.best}`);
}
{ const got = {}; const p = new Practice(e => { if (e.kind === 'serveResult') got[e.why] = (got[e.why] || 0) + 1; }, rnd); p.startServe();
  for (let i = 0; i < 60 * 60; i++) { p.update(1 / 60); const at = V(p.fromRight ? 1.6 : -1.6, 0, 7.5); if (p.stage === 'ready') p.press(at); else if (p.stage === 'dropped' && p.bounces === 1 && p.ball.vel.y < .3) p.release({ player: at, charge: .5, aimX: 0, aimZ: .5 }); }
  ok('Serves', got['Good serve'] > 5, JSON.stringify(got)); }
process.exit(bad ? 1 : 0);
