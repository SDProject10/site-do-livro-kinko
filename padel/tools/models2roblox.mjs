// Packs the Blender models for the Roblox server: node tools/models2roblox.mjs   (after models/*.py)
// Writes src/workshop/<pack>/Info.luau (what is in the pack) and Data1..n.luau (base64). src/server/Workshop.luau turns them into MeshParts.
// Every mesh stays under 15,000 triangles. Corner colours hold the paint, the soft shadows and the baked light.
import { readFileSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, read = n => JSON.parse(readFileSync(`${root}web/models/${n}.json`)), buf = s => { const b = Buffer.from(s, 'base64'); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const lin = b => (b / 255) ** 2.2, byte = x => Math.max(0, Math.min(255, Math.round(Math.max(0, x) ** (1 / 2.2) * 255))), OUT = root + 'src/workshop/', MOST = 15000; rmSync(OUT, { recursive: true, force: true });
let total = 0, most = 0;
class Pack {
  constructor(name) { this.name = name; this.list = []; this.bin = []; }
  // tris: [[a, b, c]...], at(i) → { p, n, c } in metres. info: fields for the attributes
  add(info, tris, at) {
    if (!tris.length) return; if (tris.length > MOST) { const k = tris.map(t => at(t[0]).p[0] + at(t[0]).p[2] * .001).sort((a, b) => a - b)[tris.length >> 1], side = t => at(t[0]).p[0] + at(t[0]).p[2] * .001 < k; this.add(info, tris.filter(side), at); this.add(info, tris.filter(t => !side(t)), at); return; }
    const map = new Map(), v = [], f = []; for (const t of tris) { const q = t.map(i => { if (!map.has(i)) { map.set(i, v.length); v.push(at(i)); } return map.get(i); }); if (q[0] !== q[1] && q[1] !== q[2] && q[0] !== q[2]) f.push(q); }
    if (v.length > 60000) throw Error(this.name + ' too many corners');
    const lo = [0, 1, 2].map(k => v.reduce((m, q) => Math.min(m, q.p[k]), 1e9)), hi = [0, 1, 2].map(k => v.reduce((m, q) => Math.max(m, q.p[k]), -1e9)), mid = lo.map((x, k) => (x + hi[k]) / 2), scale = Math.max(...hi.map((x, k) => x - lo[k])) / 2 / 32760 || 1e-6;
    const b = Buffer.alloc(v.length * 12 + f.length * 6); v.forEach((q, i) => { for (let k = 0; k < 3; k++) { b.writeInt16LE(Math.round((q.p[k] - mid[k]) / scale), i * 6 + k * 2); b.writeInt8(Math.max(-127, Math.min(127, Math.round(q.n[k]))), v.length * 6 + i * 3 + k); b.writeUInt8(q.c[k], v.length * 9 + i * 3 + k); } }); f.forEach((q, i) => q.forEach((x, k) => b.writeUInt16LE(x, v.length * 12 + i * 6 + k * 2)));
    this.list.push({ ...info, n: v.length, faces: f.length, scale, mid }); this.bin.push(b); total += f.length; most = Math.max(most, f.length);
  }
  save() {
    const dir = OUT + this.name + '/', text = Buffer.concat(this.bin).toString('base64'); mkdirSync(dir, { recursive: true }); const lua = x => typeof x === 'string' ? JSON.stringify(x) : Array.isArray(x) ? `{ ${x.map(lua).join(', ')} }` : typeof x === 'number' ? String(+x.toPrecision(9)) : String(x), CHUNK = 180000, parts = Math.ceil(text.length / CHUNK);
    writeFileSync(dir + 'Info.luau', `-- made by tools/models2roblox.mjs from the Blender models\nreturn { parts = ${parts}, list = {\n${this.list.map(o => `\t{ ${Object.entries(o).map(([k, x]) => `${k} = ${lua(x)}`).join(', ')} },`).join('\n')}\n} }\n`);
    for (let i = 0; i < parts; i++) writeFileSync(`${dir}Data${i + 1}.luau`, `return "${text.slice(i * CHUNK, (i + 1) * CHUNK)}"\n`);
    console.log(`${this.name}: ${this.list.length} meshes, ${this.list.reduce((s, o) => s + o.faces, 0)} triangles, ${(text.length / 1e6).toFixed(2)} MB in ${parts} parts`);
  }
}
const three = a => { const t = []; for (let i = 0; i < a.length; i += 3) t.push([a[i], a[i + 1], a[i + 2]]); return t; };
const open = m => { const p = new Int16Array(buf(m.pos)), n = new Int8Array(buf(m.nor)), N = p.length / 3, ix = buf(m.index); return { p, n, N, tris: three(N < 65536 ? new Uint16Array(ix) : new Uint32Array(ix)), P: i => [p[i * 3] * m.scale, p[i * 3 + 1] * m.scale, p[i * 3 + 2] * m.scale], Nn: i => [n[i * 3], n[i * 3 + 1], n[i * 3 + 2]] }; };

for (const id of ['club', 'sunset', 'rooftop', 'arena']) {
  const d = read('world_' + id), k = new Pack('world_' + id), light = m => { const l = new Uint8Array(buf(m.light)); return i => [0, 1, 2].map(q => (l[i * 3 + q] / 255) ** 2 * d.range); };
  const all = []; for (const m of d.meshes) if (m.material !== 'glow') { const l = light(m), N = buf(m.pos).byteLength / 6; for (let i = 0; i < N; i += 7) { const a = l(i); all.push(a[0] * .3 + a[1] * .55 + a[2] * .15); } } all.sort((a, b) => a - b); const bright = all[Math.floor(all.length * .8)] || 1;
  for (const m of d.meshes) { const g = open(m), c = new Uint8Array(buf(m.color)), l = light(m); k.add({ mat: m.material }, g.tris, i => ({ p: g.P(i), n: g.Nn(i), c: m.material === 'board' ? [14, 26, 54] : m.material === 'glow' ? [0, 1, 2].map(q => c[i * 3 + q]) : l(i).map((x, q) => byte(lin(c[i * 3 + q]) * (.28 + .72 * Math.min(1.15, x / bright)))) })); }
  const more = { rooftop: 'windows', arena: 'signs' }[id]; if (more) { const m = read(more).meshes[0], g = open(m), c = new Uint8Array(buf(m.color)), n = c.length / g.N; k.add({ mat: 'glow' }, g.tris, i => ({ p: g.P(i), n: g.Nn(i), c: [0, 1, 2].map(q => c[i * n + q]) })); }
  k.save();
  // where the props and the people in the stands go: x, y, z, turn, size, red, green, blue
  writeFileSync(`${OUT}world_${id}/Place.luau`, `return { props = {\n${Object.entries(d.props).map(([n, l]) => `\t${n} = { ${l.map(q => `{ ${q.slice(0, 8).join(', ')} }`).join(', ')} },`).join('\n')}\n}, crowd = { ${d.crowd.map(q => `{ ${q.slice(0, 8).join(', ')} }`).join(', ')} } }\n`);
}
{ const k = new Pack('props'), small = new Map(); for (const m of read('props').meshes) { const g = open(m), c = new Uint8Array(buf(m.color)), ch = m.channels; for (const dyed of [true, false]) { const tris = g.tris.filter(t => (t.reduce((s, i) => s + c[i * ch + 3], 0) > 382) === dyed), at = i => ({ p: g.P(i), n: g.Nn(i), c: [0, 1, 2].map(q => c[i * ch + q]) });
  if (!dyed && tris.length < 260 && m.material !== 'glow') { if (!small.has(m.name)) small.set(m.name, { v: [], t: [], mat: m.material, most: 0 }); const s = small.get(m.name); if (tris.length > s.most) s.most = tris.length, s.mat = m.material; for (const t of tris) s.t.push(t.map(i => s.v.push(at(i)) - 1)); } else k.add({ prop: m.name, mat: m.material, dyed }, tris, at); } }
  for (const [prop, s] of small) k.add({ prop, mat: s.mat, dyed: false }, s.t, i => s.v[i]); k.save(); } // tiny pieces of one thing become one mesh: fewer parts in the game
{ // people in the stands: three moods; the shirt is dyed in the game, everything else comes in four mixes
  const k = new Pack('fans'), hex = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16))), MIX = [['#f0c4a0', '#5a3822', '#23304a'], ['#a86f4c', '#15110f', '#5a6b86'], ['#7a4a30', '#2a1a12', '#77705f'], ['#e8b48c', '#b98a4a', '#3b3f4a']].map(a => a.map(hex));
  read('crowd').parts.forEach((m, mood) => { const g = open(m), f = new Uint8Array(buf(m.info)), kind = i => f[i * 4], shirt = t => kind(t[0]) === 1; const put = (o, tris, col) => k.add(o, tris, i => ({ p: g.P(i), n: g.Nn(i), c: col(i).map(x => byte(x * (.6 + .4 * f[i * 4 + 1] / 255))) }));
    put({ mood, mix: 0 }, g.tris.filter(shirt), () => [1, 1, 1]); MIX.forEach((c, j) => put({ mood, mix: j + 1 }, g.tris.filter(t => !shirt(t)), i => kind(i) === 0 ? c[0] : kind(i) === 2 ? c[2] : kind(i) === 3 ? c[1] : [.6, .6, .6])); }); k.save();
}
{ // a player: stiff pieces that overlap at the joints, one set for each bone, in the space of that bone
  const k = new Pack('player'), d = read('people'), BONE = ['LowerTorso', 'UpperTorso', 'Head', 'RightUpperArm', 'RightLowerArm', 'RightHand', 'LeftUpperArm', 'LeftLowerArm', 'LeftHand', 'RightUpperLeg', 'RightLowerLeg', 'RightFoot', 'LeftUpperLeg', 'LeftLowerLeg', 'LeftFoot'];
  const KIND = ['skin', 'shirt', 'trim', 'shorts', 'sock', 'shoe', 'sole', 'hair', 'eyes', 'eyes', 'lip', 'accent', 'eyes'], PAINT = { 8: [.004, .003, .003], 9: [.9, .88, .85], 12: [.1, .04, .012] }, sum = new Map();
  for (const m of d.parts) { const g = open(m), f = new Uint8Array(buf(m.info)), b = new Uint8Array(buf(m.bones)), weight = (i, j) => { const w = f[i * 4 + 3] / 255; return (b[i * 2] === j ? 1 - w : 0) + (b[i * 2 + 1] === j ? w : 0); }, kinds = [...new Set(g.tris.map(t => f[t[0] * 4]))];
    for (let j = 0; j < 15; j++) { const shirt = m.name === 'Shirt', cut = shirt ? (j === 3 || j === 6 ? .3 : .42) : .25, { q, p } = d.rest[j], local = a => [0, 1, 2].map(c => q[0][c] * a[0] + q[1][c] * a[1] + q[2][c] * a[2]);
      const extra = /^(Hair\d|Cap)/.exec(m.name)?.[0] || ''; for (const kind of kinds) { const s = { v: [], t: [] }, map = new Map(), edge = [], put = (id, make) => { if (!map.has(id)) { map.set(id, s.v.length); s.v.push(make()); } return map.get(id); };
        const corner = i => { const a = g.P(i), ao = .5 + .5 * f[i * 4 + 1] / 255; return { p: local(a.map((x, z) => x - p[z])), n: local(g.Nn(i)), ao }; }, mix = (a, b, t) => ({ p: a.p.map((x, c) => x + (b.p[c] - x) * t), n: a.n.map((x, c) => x + (b.n[c] - x) * t), ao: a.ao + (b.ao - a.ao) * t });
        for (const t of g.tris) { if (f[t[0] * 4] !== kind) continue; const w = t.map(i => weight(i, j) - cut); if (Math.max(...w) <= 0) continue; const poly = []; // cut exactly along the line where the other bone takes over: a clean edge
          for (let e = 0; e < 3; e++) { const a = t[e], b = t[(e + 1) % 3], wa = w[e], wb = w[(e + 1) % 3]; if (wa > 0) poly.push(put(a, () => corner(a))); if ((wa > 0) !== (wb > 0)) { const [lo, hi, x, y] = a < b ? [a, b, wa, wb] : [b, a, wb, wa]; poly.push(put(lo + '/' + hi, () => { const c = mix(corner(lo), corner(hi), x / (x - y)); edge.push(c); return c; })); } }
          for (let e = 2; e < poly.length; e++) s.t.push([poly[0], poly[e - 1], poly[e]]); }
        if (!s.t.length) continue;
        if (shirt && (j === 3 || j === 6) && edge.length > 6 && KIND[kind] === 'shirt') { // a round shoulder that fills the joint in every pose
          const rs = edge.map(c => Math.hypot(...c.p)).sort((a, b) => a - b), R = +(process.env.R || 0) || rs[rs.length >> 1] * 1.14, at = s.v.length; if (kind === 1) console.log('shoulder', j, R.toFixed(4), rs[0].toFixed(4), rs.at(-1).toFixed(4));
          for (let y = 0; y <= 12; y++) for (let x = 0; x <= 20; x++) { const a = y / 12 * Math.PI, b = x / 20 * Math.PI * 2, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)]; s.v.push({ p: n.map(c => c * R), n: n.map(c => c * 127), ao: .95 }); }
          for (let y = 0; y < 12; y++) for (let x = 0; x < 20; x++) { const a = at + y * 21 + x; if (y) s.t.push([a, a + 1, a + 21]); if (y < 11) s.t.push([a + 1, a + 22, a + 21]); } }
        const key = [BONE[j], KIND[kind], extra].join(); if (!sum.has(key)) sum.set(key, { bone: BONE[j], kind: KIND[kind], extra, v: [], t: [] }); const o = sum.get(key), base = o.v.length, c = PAINT[kind] || [1, 1, 1]; for (const x of s.v) o.v.push({ p: x.p, n: x.n, c: c.map(q => byte(q * x.ao)) }); for (const t of s.t) o.t.push(t.map(i => i + base)); } } }
  for (const s of sum.values()) { k.add({ bone: s.bone, kind: s.kind, extra: s.extra, mirror: false }, s.t, i => s.v[i]); if (/Hand/.test(s.bone)) k.add({ bone: s.bone, kind: s.kind, extra: s.extra, mirror: true }, s.t.map(([a, b, c]) => [a, c, b]), i => ({ p: [-s.v[i].p[0], s.v[i].p[1], s.v[i].p[2]], n: [-s.v[i].n[0], s.v[i].n[1], s.v[i].n[2]], c: s.v[i].c })); }
  k.save();
}
{ // the court: steel frame, clamps, net tape, fence wire and net cords. Glass, turf and lines are made in the game, so that players can choose their colours
  const k = new Pack('court'), lots = new Map(); for (const file of ['court', 'wire']) for (const m of read(file).meshes) { if (!['frame', 'clamp', 'tape', 'cord'].includes(m.material) && !(file === 'wire' && m.material === 'fence')) continue; const g = open(m); if (!lots.has(m.material)) lots.set(m.material, { v: [], t: [] }); const o = lots.get(m.material), base = o.v.length; for (let i = 0; i < g.N; i++) o.v.push({ p: g.P(i), n: g.Nn(i), c: [255, 255, 255] }); for (const t of g.tris) o.t.push(t.map(i => i + base)); }
  for (const [mat, o] of lots) k.add({ mat }, o.t, i => o.v[i]); k.save(); }
for (const shape of ['round', 'teardrop', 'diamond']) { // smooth where the surface is round, sharp at real edges
  const k = new Pack('racket_' + shape); for (const m of read('racket_' + shape).meshes) {
    const p = new Int16Array(buf(m.pos)), t = three(new Uint16Array(buf(m.index))), P = i => [0, 1, 2].map(c => p[i * 3 + c] * m.scale), key = i => p[i * 3] + ',' + p[i * 3 + 1] + ',' + p[i * 3 + 2], at = new Map();
    const face = t.map(([a, b, c]) => { const A = P(a), u = P(b).map((x, i) => x - A[i]), w = P(c).map((x, i) => x - A[i]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; }), len = v => Math.hypot(...v) || 1e-12;
    t.forEach((q, i) => q.forEach(c => { const h = key(c); if (!at.has(h)) at.set(h, []); at.get(h).push(i); })); const v = [], out = [], seen = new Map();
    t.forEach((q, i) => out.push(q.map(c => { const n = [0, 0, 0], f = face[i]; for (const j of at.get(key(c))) { const g = face[j]; if (f[0] * g[0] + f[1] * g[1] + f[2] * g[2] > .7 * len(f) * len(g)) for (let a = 0; a < 3; a++) n[a] += g[a]; } const l = len(n), N = n.map(x => Math.round(x / l * 127)), h = key(c) + '|' + N; if (!seen.has(h)) { seen.set(h, v.length); v.push({ p: P(c), n: N, c: [255, 255, 255] }); } return seen.get(h); })));
    k.add({ material: m.material }, out, i => v[i]); } k.save(); }
console.log(`${total} triangles, the largest mesh has ${most}`);
