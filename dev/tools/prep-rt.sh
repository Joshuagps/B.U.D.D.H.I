#!/bin/sh
# Copies the code runners into $1/rt, renaming binary files to end in .wasm
# (the Claude artifact host only serves known file types).
set -e
SRC=/home/claude/coder/rt; OUT="$1/rt"
rm -rf "$OUT"; mkdir -p "$OUT/py" "$OUT/java/teavm" "$OUT/clang/bin"
cp $SRC/pyodide/pyodide.js $SRC/pyodide/pyodide.mjs $SRC/pyodide/pyodide.asm.mjs $SRC/pyodide/pyodide.asm.wasm $SRC/pyodide/pyodide-lock.json "$OUT/py/"
cp $SRC/pyodide/python_stdlib.zip "$OUT/py/python_stdlib.zip.wasm"
sed 's/-teavm\.bin"/-teavm.bin.wasm"/g' $SRC/java/worker-java.js > "$OUT/java/worker-java.js"
python3 /home/claude/coder/tools/patch-rt.py java "$OUT/java/worker-java.js"
cat /home/claude/coder/app/bd-io.js /home/claude/coder/app/java-glue.js "$OUT/java/worker-java.js" > "$OUT/java/java-worker.js" && rm "$OUT/java/worker-java.js"
for f in compiler.wasm compiler.wasm-deobfuscator.wasm compiler.wasm-runtime.js; do cp $SRC/java/teavm/$f "$OUT/java/teavm/"; done
for f in compile runtime; do cp $SRC/java/teavm/$f-classlib-teavm.bin "$OUT/java/teavm/$f-classlib-teavm.bin.wasm"; done
for f in clang.wasm lld.wasm memfs.wasm sysroot.tar; do cp $SRC/clang/bin/$f.gz "$OUT/clang/bin/$f.gz.wasm"; done
sed -e 's/\.wasm\.gz"/.wasm.gz.wasm"/g' -e 's/sysroot\.tar\.gz"/sysroot.tar.gz.wasm"/g' $SRC/clang/runtime-manifest.v1.json > "$OUT/clang/runtime-manifest.v1.json"
cp $SRC/clang/clang-wasm.global.js "$OUT/clang/clang-wasm.global.js"
python3 /home/claude/coder/tools/patch-rt.py clang "$OUT/clang/clang-wasm.global.js"
grep -c 'gz.wasm"))' "$OUT/clang/clang-wasm.global.js" >/dev/null || { echo "clang patch failed"; exit 1; }
grep -q 'bin.wasm"' "$OUT/java/java-worker.js" || { echo "java patch failed"; exit 1; }
du -sh "$OUT"
