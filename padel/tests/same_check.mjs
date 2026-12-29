// Is the browser's game the same game? Compares every shot of three bot matches: node tests/same_check.mjs trace.txt
import { readFileSync } from 'node:fs';
import { Match } from '../web/shared.js';
const want = readFileSync(process.argv[2], 'utf8').trim().split('\n'), got = [];
for (let seed = 1; seed <= 3; seed++) {
  const seats = [1, 2, 3, 4].map(i => Match.seat(i, { level: seed + 1, style: ['patient', 'smasher', 'net', 'lobber'][(i + seed) % 4] }));
  const m = Match.new({ seats, format: 'tiebreak', deuce: 'star', seed: seed * 7919, strict: true });
  Match.start(m);
  for (let i = 0; i < 36000 && m.stage !== 'over'; i++) { Match.step(m, 1 / 30); for (const e of Match.drain(m)) got.push(e.kind === 'launch' ? [e.by, e.name, ...[e.pos.x, e.pos.y, e.pos.z, e.vel.x, e.vel.y, e.vel.z].map(n => n.toFixed(3))].join(' ') : e.kind === 'point' ? `point ${e.pair} ${e.reason} ${e.shots}` : ''); }
}
const g = got.filter(Boolean); let same = 0, worst = 0;
for (let i = 0; i < Math.max(want.length, g.length); i++) {
  const a = (want[i] || '').split(' '), b = (g[i] || '').split(' ');
  if (a.length !== b.length || a.some((x, j) => isNaN(x) ? x !== b[j] : Math.abs(x - b[j]) > 0.02)) { console.log('first difference at', i, '\n  luau', want[i], '\n  js  ', g[i]); break; }
  a.forEach((x, j) => { if (!isNaN(x)) worst = Math.max(worst, Math.abs(x - b[j])); }); same++;
}
console.log(`${same} of ${want.length} events identical, worst difference ${worst.toFixed(3)}`);
process.exit(same === want.length && same === g.length ? 0 : 1);
