#!/bin/sh
# Sticky Calendar - MIT licence, see LICENSE.
# Builds and runs the host tests, then renders the demo calendar to PNG.
# Needs a C++17 compiler (clang or g++). Usage, from firmware/sticky-calendar:
#   sh test/host/run.sh [out-dir]
set -eu
cd "$(dirname "$0")/../.."
OUT="${1:-build/host}"
BIN="${TMPDIR:-/tmp}/sticky-calendar-host"
mkdir -p "$OUT" "$BIN"
CXX="${CXX:-c++}"
SRC="src/ics.cpp src/caltime.cpp src/gfx.cpp src/layout.cpp src/config.cpp"
FLAGS="-std=c++17 -Wall -Wextra -O1 -g"
# AddressSanitizer and UBSan when the compiler has them.
if echo 'int main(){}' | "$CXX" -x c++ -fsanitize=address,undefined -o "$BIN/probe" - 2>/dev/null; then
  FLAGS="$FLAGS -fsanitize=address,undefined"
fi
"$CXX" $FLAGS -o "$BIN/test_ics" test/host/test_ics.cpp $SRC
"$BIN/test_ics"
"$CXX" $FLAGS -o "$BIN/test_feed_cache" test/host/test_feed_cache.cpp
"$BIN/test_feed_cache"
"$CXX" $FLAGS -o "$BIN/render" test/host/render.cpp $SRC
"$BIN/render" test/host/demo.ics "$OUT"
"$BIN/render" test/host/tokyo.ics "$OUT" tokyo
