#!/bin/sh
# Builds the place and plays it from start to end in a stand-in for Studio, four parts at once: sh tests/studio.sh
rojo build -o Padel.rbxl || exit 1
T=$(mktemp -d)
for g in pages drills1 drills2 online; do lune run tests/studio_sim $g > "$T/$g.txt" 2>&1 & done; wait
grep -h "FAIL\|rror" "$T"/*.txt; echo "ok: $(cat "$T"/*.txt | grep -c '^  ok')"; rm -r "$T"
