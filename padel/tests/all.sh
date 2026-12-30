#!/bin/sh
# Every group at once, each in its own process: sh tests/all.sh
T=$(mktemp -d)
for g in ball shots rules match online lobby drills profile camera cinema; do lune run tests/run -- $g > "$T/$g.txt" 2>&1 & done; wait
grep -h "FAIL\|rror" "$T"/*.txt; echo "ok: $(cat "$T"/*.txt | grep -c '^  ok')"; rm -r "$T"
