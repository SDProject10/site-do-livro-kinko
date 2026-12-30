// Packs models/out/*.glb into small JSON files for the browser version: node tools/models2web.mjs
// Positions become whole tenths of a millimetre (big venues: millimetres), so a model is a few kilobytes and needs no loader library.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
mkdirSync('web/models', { recursive: true });
const TYPES = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, SIZE = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
for (const file of readdirSync('models/out').filter(f => /^(racket_\w+|ball|court|wire|windows|signs)\.glb$/.test(f))) {
  const buf = readFileSync('models/out/' + file), jl = buf.readUInt32LE(12), g = JSON.parse(buf.subarray(20, 20 + jl)), bin = buf.subarray(28 + jl);
  const read = i => { const a = g.accessors[i], v = g.bufferViews[a.bufferView], T = TYPES[a.componentType], n = SIZE[a.type], out = new Float64Array(a.count * n), at = (v.byteOffset || 0) + (a.byteOffset || 0), step = v.byteStride || n * T.BYTES_PER_ELEMENT, k = a.normalized ? (T === Uint16Array ? 65535 : 255) : 1; for (let r = 0; r < a.count; r++) { const view = new T(bin.buffer.slice(bin.byteOffset + at + r * step, bin.byteOffset + at + r * step + n * T.BYTES_PER_ELEMENT)); for (let c = 0; c < n; c++) out[r * n + c] = view[c] / k; } return out; };
  const meshes = [], used = {};
  for (const node of g.nodes.filter(n => n.mesh !== undefined)) for (const p of g.meshes[node.mesh].primitives) {
    const pos = read(p.attributes.POSITION), nor = read(p.attributes.NORMAL), uv = p.attributes.TEXCOORD_0 !== undefined ? read(p.attributes.TEXCOORD_0) : null, col = p.attributes.COLOR_0 !== undefined ? read(p.attributes.COLOR_0) : null, ind = read(p.indices);
    const most = pos.reduce((m, x) => Math.max(m, Math.abs(x)), 0), scale = most / 32767, mat = g.materials[p.material], cn = col ? SIZE[g.accessors[p.attributes.COLOR_0].type] : 0;
    const o = { name: node.name, material: mat.name, scale, pos: b64(Int16Array.from(pos, x => Math.round(x / scale))), nor: b64(Int8Array.from(nor, x => Math.round(x * 127))), index: b64(pos.length / 3 < 65536 ? Uint16Array.from(ind) : Uint32Array.from(ind)) };
    if (uv && uv.some(x => x !== 0 && x !== 1)) o.uv = b64(Float32Array.from(uv, (x, i) => i % 2 ? 1 - x : x));
    if (col) o.color = b64(Uint8Array.from({ length: pos.length }, (_, i) => Math.round(255 * Math.min(1, col[Math.floor(i / 3) * cn + i % 3]) ** (1 / 2.2))));
    meshes.push(o);
    const b = mat.pbrMetallicRoughness || {}; used[mat.name] = { color: (b.baseColorFactor || [1, 1, 1]).slice(0, 3).map(x => +x.toFixed(4)), rough: b.roughnessFactor ?? 1, metal: b.metallicFactor ?? 1 };
  }
  const text = JSON.stringify({ meshes, materials: used }).replaceAll('},{', '},\n{');
  writeFileSync('web/models/' + file.replace('.glb', '.json'), text); console.log(file, Math.round(text.length / 1024) + ' KB');
}
