#!/bin/sh
# The browser's copy of the game must pass the same tests. Run from the project folder: sh tests/js.sh   (needs node and luau-ast)
T=$(mktemp -d); node tools/luau2js.mjs "$T/tests.mjs" || exit 1
cat > "$T/run.mjs" <<J
import { readFileSync } from 'node:fs'; import { L } from '$PWD/web/luau.js';
L.process = { args: process.argv.slice(2) }; L.fs = { readFile: f => readFileSync(f, 'utf8') };
await import('./tests.mjs');
J
for g in ball shots rules match drills profile camera cinema; do node "$T/run.mjs" $g > "$T/$g.txt" 2>&1 & done; wait
grep -h "FAIL\|Error" "$T"/*.txt; echo "ok: $(cat "$T"/*.txt | grep -c '^  ok')"; rm -r "$T"
