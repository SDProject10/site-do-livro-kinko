#!/bin/sh
# Compila o filme genérico dentro do Bloodshot: MOTOR=/caminho/bloodshot compila.sh
set -e; D=$(cd "$(dirname "$0")/.." && pwd); cd "${MOTOR:-$HOME/bloodshot}"
cp "$D/assets/mecanismo_filme.blood" src/examples/flagship/; mkdir -p target
BLOOD_CC=${BLOOD_CC:-clang-20} BLOODSHOT_TRACE=cpu ./scripts/bloodshot build src/examples/flagship/mecanismo_filme.blood
