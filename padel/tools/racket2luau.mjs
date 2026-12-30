// The Blender rackets as Luau data, one module per shape (Studio does not like scripts over 200,000 letters).
// Run after tools/models2web.mjs:  node tools/racket2luau.mjs
import { readFileSync, writeFileSync } from 'node:fs';
for (const [s, name] of [['round', 'Round'], ['teardrop', 'Teardrop'], ['diamond', 'Diamond']]) {
  const d = JSON.parse(readFileSync(`web/models/racket_${s}.json`)); let o = '--!strict\n-- Made by tools/racket2luau.mjs from the Blender model. Do not edit. 16-bit numbers as base64.\nreturn {\n';
  for (const m of d.meshes) o += `\t{ material = "${m.material}", points = ${Buffer.from(m.pos, 'base64').length / 6}, faces = ${Buffer.from(m.index, 'base64').length / 6}, scale = ${m.scale}, pos = "${m.pos}", index = "${m.index}" },\n`;
  writeFileSync(`src/client/Racket${name}.luau`, o + '}\n'); console.log(name, o.length);
}
