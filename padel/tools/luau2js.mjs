// Turns src/shared/*.luau into web/shared.js, so the browser version runs exactly the same rules, physics, bots and coach.
// Usage: node tools/luau2js.mjs     (needs luau-ast on the PATH). It supports the plain subset of Luau used in src/shared.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
const DIR = 'src/shared/', JSWORDS = new Set('new return function default in var this case class delete switch try catch throw void with yield enum export import super static let const await typeof instanceof package public private null undefined arguments eval name length'.split(' '));
// With a second argument (a file name) it also turns the tests into JavaScript, so the browser's copy passes the same tests.
const TESTS = process.argv[2], path = {};
const files = readdirSync(DIR).filter(f => f.endsWith('.luau')).map(f => (path[f.slice(0, -5)] = DIR + f, f.slice(0, -5)));
if (TESTS) for (const f of readdirSync('tests')) if (/^(kit|run|\w+_test)\.luau$/.test(f)) { path[f.slice(0, -5)] = 'tests/' + f; files.push(f.slice(0, -5)); }
const ast = {}, deps = {};
for (const f of files) {
  ast[f] = JSON.parse(execFileSync('luau-ast', [path[f]], { maxBuffer: 1 << 28 }).toString()).root;
  deps[f] = [...readFileSync(path[f], 'utf8').matchAll(/require\("\.(?:\/|\.\/src\/shared\/)(\w+)"\)/g)].map(m => m[1]);
}
const order = [];
const visit = (f, path = []) => { if (path.includes(f)) throw Error('circular: ' + path.concat(f)); if (!order.includes(f)) { deps[f].forEach(d => visit(d, path.concat(f))); order.push(f); } };
files.forEach(f => visit(f)); // the shared modules come first, then kit, then the tests
if (TESTS) order.splice(0, order.length, ...order.filter(f => path[f].startsWith(DIR)), 'kit', ...order.filter(f => path[f].startsWith('tests/') && f !== 'kit' && f !== 'run'), 'run');

// functions that return several values hand back an array
const multi = new Set(), single = new Set();
const strip = e => { while (e && (e.type === 'AstExprTypeAssertion' || e.type === 'AstExprGroup')) e = e.expr; return e; };
const returns = (n, out) => { if (!n || typeof n !== 'object') return out; if (Array.isArray(n)) { n.forEach(x => returns(x, out)); return out; } if (n.type === 'AstExprFunction') return out; if (n.type === 'AstStatReturn') out.push(n.list.length); for (const k in n) if (k !== 'location') returns(n[k], out); return out; };
const nameOf = e => e.type === 'AstExprIndexName' ? e.index : e.type === 'AstExprLocal' ? e.local.name : e.type === 'AstExprGlobal' ? e.global : e.type === 'AstLocal' ? e.name : null;
let file = '';
const key = e => { const n = nameOf(e); return e.type === 'AstExprIndexName' ? '.' + n : file + ':' + n; };
const scan = n => { if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach(scan); if (n.type === 'AstStatFunction' || n.type === 'AstStatLocalFunction') { const nm = key(n.name), r = returns(n.func.body, []); if (r.length) (r.some(x => x > 1) ? multi : single).add(nm); } for (const k in n) if (k !== 'location') scan(n[k]); };
order.forEach(f => { file = f; scan(ast[f]); });
// Module.x = x keeps what x returns
order.forEach(f => ast[f].body.forEach(s => { if (s.type === 'AstStatAssign' && s.vars[0].type === 'AstExprIndexName' && s.values[0].type === 'AstExprLocal' && multi.has(f + ':' + s.values[0].local.name)) multi.add('.' + s.vars[0].index); }));
for (const m of multi) if (single.has(m)) throw Error('two functions share the name ' + m + ', one returns several values');

const num = e => { e = strip(e); return e.type === 'AstExprConstantNumber'; };
const bool = e => { e = strip(e); return e.type === 'AstExprConstantBool' || (e.type === 'AstExprBinary' && (e.op.startsWith('Compare') || ((e.op === 'And' || e.op === 'Or') && bool(e.left) && bool(e.right)))) || (e.type === 'AstExprUnary' && e.op === 'Not'); };
let names, used, multiFn;
const local = l => { const key = l.name + '@' + l.location; if (!names.has(key)) { let n = JSWORDS.has(l.name) || BUILT.has(l.name) ? l.name + '_' : l.name; if (used.has(n)) { let i = 2; while (used.has(n + '_' + i)) i++; n += '_' + i; } used.add(n); names.set(key, n); } return names.get(key); };
const BUILT = new Set('L V add sub mul div neg mod fdiv pow len get put truthy str keysOf listy same Math'.split(' '));
const isMulti = e => { e = strip(e); return e.type === 'AstExprCall' && multi.has(key(e.func)) && !(e.func.type === 'AstExprIndexName' && ['string', 'table', 'math'].includes(e.func.expr?.global)); };
const prop = k => /^[A-Za-z_$][\w$]*$/.test(k) ? '.' + k : '[' + JSON.stringify(k) + ']';
const cond = e => bool(e) ? X(e) : `truthy(${X(e)})`;
const list = a => a.map((e, i) => e.type === 'AstExprVarargs' ? '...$va' : i === a.length - 1 && isMulti(e) ? '...' + call(strip(e)) : X(e)).join(', ');
const call = e => {
  const f = e.func;
  if (f.type === 'AstExprGlobal') {
    if (f.global === 'require') { const r = strip(e.args[0]).value; return r.startsWith('@lune/') ? 'L.' + r.slice(6) : r.split('/').pop(); }
    return { tostring: 'str', type: 'L.type', tonumber: 'L.tonumber', print: 'console.log', error: 'L.error', next: 'L.next' }[f.global] + `(${list(e.args)})`;
  }
  if (f.type === 'AstExprIndexName' && f.expr.type === 'AstExprGlobal') {
    const lib = f.expr.global, k = f.index;
    if (lib === 'table' && k === 'insert' && e.args.length === 2) return `${X(e.args[0])}.push(${X(e.args[1])})`;
    if (lib === 'math' && ['abs', 'cos', 'sin', 'sqrt', 'floor', 'max', 'min', 'atan2', 'sign'].includes(k)) return `Math.${k}(${list(e.args)})`;
    if (lib === 'vector' && k === 'create') return `V(${list(e.args)})`;
    return `L.${lib}_${k}(${list(e.args)})`;
  }
  return `${X(f)}(${list(e.args)})`;
};
const OPS = { Add: 'add', Sub: 'sub', Mul: 'mul', Div: 'div', Mod: 'mod', FloorDiv: 'fdiv', Pow: 'pow' };
const CMP = { CompareEq: '===', CompareNe: '!==', CompareLt: '<', CompareLe: '<=', CompareGt: '>', CompareGe: '>=' };
function X(e) {
  switch (e.type) {
    case 'AstExprConstantNil': return 'undefined';
    case 'AstExprConstantBool': return String(e.value);
    case 'AstExprConstantNumber': return String(e.value);
    case 'AstExprConstantString': return JSON.stringify(e.value);
    case 'AstExprLocal': return local(e.local);
    case 'AstExprGlobal': throw Error('global ' + e.global);
    case 'AstExprGroup': return `(${X(e.expr)})`;
    case 'AstExprTypeAssertion': return X(e.expr);
    case 'AstExprCall': return isMulti(e) ? call(e) + '[0]' : call(e);
    case 'AstExprIndexName':
      if (e.expr.type === 'AstExprGlobal') return { 'math.huge': 'Infinity', 'math.pi': 'Math.PI', 'vector.zero': 'L.zero', 'vector.create': 'V' }[e.expr.global + '.' + e.index] || (() => { throw Error('value ' + e.expr.global + '.' + e.index); })();
      return X(e.expr) + prop(e.index);
    case 'AstExprIndexExpr': { const k = strip(e.index); if (k.type === 'AstExprConstantNumber') return `${X(e.expr)}[${k.value - 1}]`; if (k.type === 'AstExprConstantString') return X(e.expr) + prop(k.value); return `get(${X(e.expr)}, ${X(e.index)})`; }
    case 'AstExprUnary': return e.op === 'Not' ? `!${bool(e.expr) ? '(' + X(e.expr) + ')' : cond(e.expr)}` : e.op === 'Len' ? `len(${X(e.expr)})` : num(e.expr) ? `(-${X(e.expr)})` : `neg(${X(e.expr)})`;
    case 'AstExprBinary':
      if (OPS[e.op]) return `${OPS[e.op]}(${X(e.left)}, ${X(e.right)})`;
      if (/Eq|Ne/.test(e.op) && !/Constant/.test(strip(e.left).type + strip(e.right).type) && ![e.left, e.right].some(x => ['AstExprUnary', 'AstExprBinary'].includes(strip(x).type))) return `${e.op === 'CompareNe' ? '!' : ''}same(${X(e.left)}, ${X(e.right)})`;
      if (CMP[e.op]) return `(${X(e.left)} ${CMP[e.op]} ${X(e.right)})`;
      if (e.op === 'Concat') return `(str(${X(e.left)}) + str(${X(e.right)}))`;
      if (e.op === 'And') return bool(e.left) ? `(${X(e.left)} && ${X(e.right)})` : `(truthy(L.t = ${X(e.left)}) ? ${X(e.right)} : L.t)`;
      if (e.op === 'Or') return bool(e.left) ? `(${X(e.left)} || ${X(e.right)})` : `(truthy(L.t = ${X(e.left)}) ? L.t : ${X(e.right)})`;
      break;
    case 'AstExprIfElse': return `(${cond(e.condition)} ? ${X(e.trueExpr)} : ${X(e.falseExpr)})`;
    case 'AstExprFunction': return fn(e, '');
    case 'AstExprTable': {
      if (!e.items.length) return '[]';
      const named = e.items.filter(i => i.kind !== 'item');
      if (!named.length) return `[${list(e.items.map(i => i.value))}]`;
      if (named.length !== e.items.length) throw Error('mixed table');
      return `{ ${named.map(i => `${i.kind === 'general' ? `[${X(i.key)}]` : JSON.stringify(i.key.value)}: ${X(i.value)}`).join(', ')} }`;
    }
  }
  throw Error('expression ' + e.type + ' ' + (e.op || ''));
}
function fn(f, name) {
  const before = multiFn; multiFn = returns(f.body, []).some(x => x > 1);
  const s = `function ${name}(${f.args.map(local).concat(f.vararg ? ['...$va'] : []).join(', ')}) ${B(f.body)}`;
  multiFn = before; return s;
}
let depth = 0, loops = 0;
const pad = () => '  '.repeat(depth);
function B(b) { depth++; const s = b.body.map(x => S(x)).filter(Boolean).map(x => pad() + x).join('\n'); depth--; return `{\n${s}\n${pad()}}`; }
const assign = (t, val) => { t = strip(t); if (t.type === 'AstExprIndexExpr') { const k = strip(t.index); if (k.type !== 'AstExprConstantNumber' && k.type !== 'AstExprConstantString') return `put(${X(t.expr)}, ${X(t.index)}, ${val})`; } return `${X(t)} = ${val}`; };
function S(s) {
  switch (s.type) {
    case 'AstStatTypeAlias': return '';
    case 'AstStatBlock': return B(s);
    case 'AstStatBreak': return 'break;';
    case 'AstStatContinue': return 'continue;';
    case 'AstStatExpr': return call(strip(s.expr)) + ';';
    case 'AstStatReturn': {
      if (!s.list.length) return 'return;';
      if (!multiFn) return `return ${X(s.list[0])};`;
      if (s.list.length === 1 && isMulti(s.list[0])) return `return ${call(strip(s.list[0]))};`;
      return `return [${list(s.list)}];`;
    }
    case 'AstStatLocal': {
      if (!s.values.length) return `let ${s.vars.map(local).join(', ')};`;
      if (s.vars.length === 1) { const val = X(s.values[0]); return `let ${local(s.vars[0])} = ${val};`; }
      if (s.values.length === 1 && isMulti(s.values[0])) { const val = call(strip(s.values[0])); return `let [${s.vars.map(local).join(', ')}] = ${val};`; }
      const vals = s.values.map(X); return `let ${s.vars.map((l, i) => local(l) + (i < vals.length ? ' = ' + vals[i] : '')).join(', ')};`;
    }
    case 'AstStatLocalFunction': { const n = local(s.name); return fn(s.func, n); }
    case 'AstStatFunction': return `${X(s.name)} = ${fn(s.func, '')};`;
    case 'AstStatAssign': {
      if (s.vars.length === 1) return assign(s.vars[0], X(s.values[0])) + ';';
      if (s.values.length === 1 && isMulti(s.values[0])) return `{ const $r = ${call(strip(s.values[0]))}; ${s.vars.map((t, i) => assign(t, `$r[${i}]`)).join('; ')}; }`;
      const vals = s.values.map(X); return `{ const $r = [${vals.join(', ')}]; ${s.vars.map((t, i) => assign(t, `$r[${i}]`)).join('; ')}; }`;
    }
    case 'AstStatCompoundAssign': return assign(s.var, s.op === 'Concat' ? `str(${X(s.var)}) + str(${X(s.value)})` : `${OPS[s.op]}(${X(s.var)}, ${X(s.value)})`) + ';';
    case 'AstStatIf': return `if (${cond(s.condition)}) ${B(s.thenbody)}` + (s.elsebody ? ' else ' + (s.elsebody.type === 'AstStatIf' ? S(s.elsebody) : B(s.elsebody)) : '');
    case 'AstStatWhile': return `while (${cond(s.condition)}) ${B(s.body)}`;
    case 'AstStatFor': {
      const from = X(s.from), to = X(s.to), step = s.step ? X(s.step) : '1', v = local(s.var), i = ++loops;
      const down = step.startsWith('(-') || step.startsWith('-');
      return `for (let ${v} = ${from}, $e${i} = ${to}; ${v} ${down ? '>=' : '<='} $e${i}; ${v} += ${step}) ${B(s.body)}`;
    }
    case 'AstStatForIn': {
      if (s.values[0].type === 'AstExprCall' && s.values[0].func.index === 'gmatch') return `for (const ${local(s.vars[0])} of ${X(s.values[0])}) ${B(s.body)}`;
      const i = ++loops, src = X(s.values[0]), k = local(s.vars[0]), v = s.vars[1] ? local(s.vars[1]) : null;
      const body = B(s.body).replace('{\n', `{ const ${k} = $k${i} ? $k${i}[$i${i}] : $i${i} + 1${v ? `, ${v} = $k${i} ? $t${i}[$k${i}[$i${i}]] : $t${i}[$i${i}]` : ''};\n`);
      return `for (let $t${i} = ${src}, $k${i} = listy($t${i}) ? null : keysOf($t${i}), $n${i} = ($k${i} || $t${i}).length, $i${i} = 0; $i${i} < $n${i}; $i${i}++) ${body}`;
    }
  }
  throw Error('statement ' + s.type);
}
let out = `// Made by tools/luau2js.mjs from src/shared/*.luau. Do not edit here: change the Luau files and run the tool again.
import { L, V, add, sub, mul, div, neg, mod, fdiv, pow, len, get, put, truthy, str, keysOf, listy, same } from './luau.js';
`;
for (const f of order) {
  names = new Map(); file = f; used = new Set(files); multiFn = false; depth = 0;
  const body = ast[f].body, last = body[body.length - 1];
  if (last.type !== 'AstStatReturn') { out += body.map(S).filter(Boolean).join('\n') + '\n'; continue; }
  depth = 1;
  // the module's own table keeps a different name inside
  const text = body.slice(0, -1).filter(s => !(s.type === 'AstStatLocal' && s.values.length && s.values.every(v => strip(v).type === 'AstExprCall' && strip(v).func.global === 'require') && s.vars.every((l, i) => strip(strip(s.values[i]).args[0]).value.split('/').pop() === l.name && (names.set(l.name + '@' + l.location, l.name), true)))).map(S).filter(Boolean).map(x => '  ' + x).join('\n');
  out += `\nexport const ${f} = (() => {\n${text}\n  return ${X(last.list[0])};\n})();\n`;
}
writeFileSync(TESTS || 'web/shared.js', out.replace("'./luau.js'", TESTS ? JSON.stringify(process.cwd() + '/web/luau.js') : "'./luau.js'"));
if (TESTS) writeFileSync('web/shared.js', out.slice(0, out.indexOf('\nexport const kit = ')));
console.log('web/shared.js:', out.split('\n').length, 'lines from', order.join(', '));
