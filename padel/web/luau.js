// The small part of Luau that shared.js needs: vectors, tables that count from 1, and its idea of true and false.
const f = Math.fround;
export class Vec { constructor(x, y, z) { this.x = f(x); this.y = f(y); this.z = f(z); } }
export const V = (x, y, z) => new Vec(x, y, z === undefined ? 0 : z);
const N = 'number';
export const add = (a, b) => typeof a === N ? a + b : new Vec(a.x + b.x, a.y + b.y, a.z + b.z);
export const sub = (a, b) => typeof a === N ? a - b : new Vec(a.x - b.x, a.y - b.y, a.z - b.z);
export const mul = (a, b) => typeof a === N ? (typeof b === N ? a * b : (a = f(a), new Vec(b.x * a, b.y * a, b.z * a))) : typeof b === N ? (b = f(b), new Vec(a.x * b, a.y * b, a.z * b)) : new Vec(a.x * b.x, a.y * b.y, a.z * b.z);
export const div = (a, b) => typeof a === N ? a / b : (b = f(b), new Vec(a.x / b, a.y / b, a.z / b));
export const neg = a => typeof a === N ? -a : new Vec(-a.x, -a.y, -a.z);
export const mod = (a, b) => a - Math.floor(a / b) * b;
export const fdiv = (a, b) => Math.floor(a / b);
export const pow = (a, b) => a ** b;
export const len = t => t.length;
export const get = (t, k) => typeof k === N && Array.isArray(t) ? t[k - 1] : t[k];
export const put = (t, k, v) => { if (typeof k === N && Array.isArray(t)) t[k - 1] = v; else if (v === undefined) delete t[k]; else t[k] = v; };
export const truthy = x => x !== undefined && x !== false && x !== null;
export const same = (a, b) => a === b || (a instanceof Vec && b instanceof Vec && a.x === b.x && a.y === b.y && a.z === b.z);
export const str = x => x === undefined ? 'nil' : String(x);
export const keysOf = t => Object.keys(t).filter(k => t[k] !== undefined);
export const listy = t => Array.isArray(t) && (t.length > 0 || Object.keys(t).length === 0);
// single precision at every step, as Luau's vectors do
const dot = (a, b) => f(f(f(a.x * b.x) + f(a.y * b.y)) + f(a.z * b.z));
const xor2 = (a, b) => (a >>> 0) ^ (b >>> 0);
export const L = {
  t: undefined, zero: new Vec(0, 0, 0),
  type: x => x === undefined || x === null ? 'nil' : x instanceof Vec ? 'vector' : typeof x === 'object' ? 'table' : typeof x,
  tonumber: x => { const n = Number(x); return Number.isNaN(n) ? undefined : n; },
  math_exp: Math.exp, math_clamp: (x, a, b) => x < a ? a : x > b ? b : x, math_rad: d => d * Math.PI / 180, math_round: x => Math.sign(x) * Math.floor(Math.abs(x) + 0.5),
  bit32_bxor: (...a) => a.reduce(xor2) >>> 0, bit32_rshift: (a, n) => (a >>> 0) >>> n,
  vector_magnitude: a => f(Math.sqrt(dot(a, a))), vector_dot: (a, b) => dot(a, b),
  vector_cross: (a, b) => new Vec(f(a.y * b.z) - f(a.z * b.y), f(a.z * b.x) - f(a.x * b.z), f(a.x * b.y) - f(a.y * b.x)),
  vector_normalize: a => { const m = f(1 / f(Math.sqrt(dot(a, a)))); return new Vec(a.x * m, a.y * m, a.z * m); },
  table_clone: t => Array.isArray(t) ? Object.assign([], t) : { ...t }, table_sort: (t, less) => { t.sort((a, b) => less(a, b) ? -1 : less(b, a) ? 1 : 0); },
  string_find: (s, x) => { const i = s.indexOf(x); return i < 0 ? undefined : i + 1; },
};
// extra library calls that only the tests use
const fmt = (s, ...a) => { let i = 0; return s.replace(/%(-?)(\d*)(?:\.(\d+))?([dfsg%])/g, (_, left, w, p, c) => { if (c === '%') return '%'; const x = a[i++]; let r = c === 'f' ? x.toFixed(p === undefined ? 6 : +p) : c === 'd' ? String(Math.trunc(x)) : str(x); return left ? r.padEnd(+w) : r.padStart(+w); }); };
Object.assign(L, { string_format: fmt, string_rep: (s, n) => s.repeat(n), string_sub: (s, a, b) => s.slice(a > 0 ? a - 1 : a, b === undefined || b === -1 ? undefined : b < 0 ? b + 1 : b),
  string_gmatch: (s, p) => [...s.matchAll(new RegExp(p.replaceAll('%a', '[A-Za-z]').replaceAll('%', '\\'), 'g'))].map(m => m[1] ?? m[0]),
  table_remove: (t, i) => i === undefined ? t.pop() : t.splice(i - 1, 1)[0],
  table_concat: (t, j = '') => t.map(str).join(j), table_find: (t, x) => { const i = t.indexOf(x); return i < 0 ? undefined : i + 1; }, math_deg: r => r * 180 / Math.PI,
  os_clock: () => performance.now() / 1000, error: m => { throw Error(m); }, next: t => keysOf(t)[0] });
// Tables may be arrays that carry names: turn them into plain objects before saving
export const plain = x => Array.isArray(x) && !listy(x) ? plain({ ...x }) : Array.isArray(x) ? x.map(plain) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plain(v)])) : x;
