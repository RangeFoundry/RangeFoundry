#!/bin/sh
# Builds model/hole-net.wasm from model/hole-net.c. Another version of the compiler writes other bytes, so only this one will do.
set -eu
cd "$(dirname "$0")/../model"
version=0.17.1
if [ "$(zig version)" != "$version" ]; then
  echo "This needs Zig $version as zig, from ziglang.org" >&2
  exit 1
fi
# no C library and no entry: the file holds the net and nothing else, and asks the browser for nothing
zig cc -target wasm32-freestanding -mcpu=generic+simd128 -std=c23 -O3 -Wall -Wextra -Werror \
  -nostdlib -Wl,--no-entry -Wl,--strip-all -o hole-net.wasm hole-net.c
