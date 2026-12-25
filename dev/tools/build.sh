#!/bin/sh
# Builds one version of B.U.D.D.H.I. Code.  Usage: build.sh web|desktop|claude OUTDIR
set -e
MODE="$1"; OUT="$2"; HERE=/home/claude/coder; REPO=/home/claude/b.u.d.d.h.i
[ -n "$MODE" ] && [ -n "$OUT" ] || { echo "usage: build.sh web|desktop|claude OUTDIR"; exit 1; }
node $HERE/tools/build-i18n.js >/dev/null
rm -rf "$OUT"; mkdir -p "$OUT"
cp $HERE/app/index.html $HERE/app/app.js $HERE/app/editor.js $HERE/app/i18n.js $HERE/app/run-worker.js $HERE/app/py-worker.mjs $HERE/app/bd-io.js $HERE/app/gfx.js "$OUT/"
mkdir -p "$OUT/pylib" && for f in $HERE/app/pylib/*.py; do cp "$f" "$OUT/pylib/$(basename "$f").txt"; done
$HERE/tools/prep-rt.sh "$OUT" >/dev/null
SB='supabase: { url: "https://cwdpiqxssxqfuvnwixhr.supabase.co", key: "sb_publishable_Azdykbe_ZTto2WSbWQVirQ_MFWvLYFN" }'
SITE='siteUrl: "https://joshuagps.github.io/B.U.D.D.H.I/"'
case "$MODE" in
  web) echo "window.BUDDHI_CONFIG = { mode: \"web\", $SITE, pwa: true, pyPackages: \"cdn\", downloadUrl: \"https://github.com/Joshuagps/B.U.D.D.H.I/releases/latest/download/BUDDHI-windows.zip\", $SB };" > "$OUT/config.js" ;;
  desktop) echo "window.BUDDHI_CONFIG = { mode: \"desktop\", pyPackages: \"cdn\", $SITE };" > "$OUT/config.js" ;;
  claude) echo "window.BUDDHI_CONFIG = { mode: \"claude\", $SITE };" > "$OUT/config.js" ;;
  *) echo "unknown mode"; exit 1 ;;
esac
{ cat $HERE/tools/licenses-head.txt
  if [ "$MODE" != claude ]; then printf '=== On-device AI ===\n\nWebLLM (github.com/mlc-ai/web-llm), Copyright MLC contributors, Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0). It runs the optional on-device AI. The AI models are not included: when you press "Download and start", your browser downloads them from huggingface.co/mlc-ai. Qwen2.5-Coder models are by Alibaba Cloud (Apache 2.0).\n\n'; fi
  printf '=== Full notices: java-wasm ===\n\n'; cat $HERE/node_modules/@live-codes/java-wasm/THIRD-PARTY-NOTICES.md
  printf '\n\n=== Full notices: clang-wasm ===\n\n'; cat $HERE/node_modules/@live-codes/clang-wasm/THIRD-PARTY-NOTICES.md
  printf '\n\n=== CodeMirror licence ===\n\n'; cat $HERE/node_modules/codemirror/LICENSE
  if [ "$MODE" = desktop ]; then printf '\n\n'; cat $HERE/tools/node-license.txt; fi
} > "$OUT/licenses.txt"
if [ "$MODE" != claude ]; then cp $REPO/webllm.js $REPO/webllm-worker.js "$OUT/"; fi
if [ "$MODE" = web ]; then
  cp $HERE/app/manifest.webmanifest "$OUT/"; mkdir -p "$OUT/icons"; cp $REPO/icons/*.png "$OUT/icons/"
  sed "s/__VERSION__/$(date -u +%Y%m%d%H%M%S)/" $HERE/app/sw.js > "$OUT/sw.js"
fi
if [ "$MODE" = claude ]; then
  # no service worker, no install manifest, no on-device AI in the Claude version
  sed -i '/rel="manifest"/d' "$OUT/index.html"
fi
du -sh "$OUT"
