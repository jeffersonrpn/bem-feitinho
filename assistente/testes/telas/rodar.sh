#!/bin/bash
# Testa as telas no computador. Precisa de g++ e git. Uso: bash rodar.sh [sementes...]
# GFX=<pasta da Adafruit GFX> usa uma cópia que já existe. As fotos ficam em fotos/
set -euo pipefail
cd "$(dirname "$0")"
GFX=${GFX:-.cache/gfx}
[ -d "$GFX" ] || git clone -q --depth 1 --branch 2.0.1 https://github.com/adafruit/Adafruit-GFX-Library "$GFX"
FONTE=$GFX; [ -f "$FONTE/Adafruit_GFX.cpp" ] || FONTE=$GFX/src
mkdir -p .cache fotos
rm -f fotos/*
OPC="-g -O1 -std=c++20 -fsanitize=address,undefined -fno-sanitize-recover=undefined -DARDUINO=10819 -DESP32 -Istubs -I$FONTE"
g++ $OPC -w -fpermissive -c "$FONTE/Adafruit_GFX.cpp" -o .cache/gfx.o &
g++ $OPC -w -c conferir.cpp -o .cache/conferir.o &
g++ $OPC -w -c aleatorio.cpp -o .cache/aleatorio.o &
for p in $(jobs -p); do wait "$p"; done
g++ -fsanitize=address,undefined .cache/conferir.o .cache/gfx.o -o .cache/conferir
g++ -fsanitize=address,undefined .cache/aleatorio.o .cache/gfx.o -o .cache/aleatorio
FALHOU=0
.cache/conferir || FALHOU=1
[ $# -gt 0 ] || set -- 1 2 3
printf '%s\n' "$@" | xargs -P 4 -n 1 .cache/aleatorio || FALHOU=1
# Junta as fotos em uma imagem, se houver Pillow
python3 -c "import PIL" 2>/dev/null && python3 folha.py
exit $FALHOU
